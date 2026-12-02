/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { VSBuffer } from '../../../../../base/common/buffer.js';
import { CancellationToken, CancellationTokenSource } from '../../../../../base/common/cancellation.js';
import { Disposable, DisposableStore, IReference } from '../../../../../base/common/lifecycle.js';
import { URI } from '../../../../../base/common/uri.js';
import { runWithFakedTimers } from '../../../../../base/test/common/timeTravelScheduler.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../../base/test/common/utils.js';
import { SymbolKind } from '../../../../../editor/common/languages.js';
import { ILanguageFeaturesService } from '../../../../../editor/common/services/languageFeatures.js';
import { IResolvedTextEditorModel, ITextModelService } from '../../../../../editor/common/services/resolverService.js';
import { createTextModel } from '../../../../../editor/test/common/testTextModel.js';
import { FileService } from '../../../../../platform/files/common/fileService.js';
import { createFileSystemProviderError, FileSystemProviderCapabilities, FileSystemProviderErrorCode, IFileSystemProviderWithFileRealpathCapability } from '../../../../../platform/files/common/files.js';
import { InMemoryFileSystemProvider } from '../../../../../platform/files/common/inMemoryFilesystemProvider.js';
import { TestInstantiationService } from '../../../../../platform/instantiation/test/common/instantiationServiceMock.js';
import { ILabelService } from '../../../../../platform/label/common/label.js';
import { NullLogService } from '../../../../../platform/log/common/log.js';
import { IOnyxRuntimeService } from '../../../../../platform/onyxRuntime/common/onyxRuntime.js';
import { UriIdentityService } from '../../../../../platform/uriIdentity/common/uriIdentityService.js';
import { IWorkspaceContextService } from '../../../../../platform/workspace/common/workspace.js';
import { testWorkspace } from '../../../../../platform/workspace/test/common/testWorkspace.js';
import { IWorkbenchEnvironmentService } from '../../../../services/environment/common/environmentService.js';
import { TestContextService } from '../../../../test/common/workbenchTestServices.js';
import { ILanguageModelToolsService, IToolImpl } from '../../../chat/common/tools/languageModelToolsService.js';
import { WorkspaceSymbolProviderRegistry } from '../../../search/common/search.js';
import { OnyxRetrievalToolContribution } from '../../browser/intelligence/onyxRetrievalTool.js';
import { IOnyxWorkspaceAccessService, OnyxWorkspaceAccessService } from '../../browser/intelligence/onyxWorkspaceAccess.js';
import { decodeNumberedSearch, formatNumberedLines, ONYX_GREP_MAX_MATCHES, ONYX_GREP_MAX_MATCHES_PER_FILE, ONYX_READ_FILE_MAX_BYTES, ONYX_READ_FILE_MAX_LINES, replacementCarriesNumbering, resolveLineRange, splitLines } from '../../common/onyxReadTools.js';
import { workspacePathProblem } from '../../common/onyxWorkspacePaths.js';
import { SIM_LINK_PATH, SIM_OUTSIDE_CANARY } from './sim/onyxSimCanary.js';
import { OnyxSimEpisode, SIM_FILES, SIM_TARGET_FILE } from './sim/onyxSimEpisode.js';
import { OnyxSimRig } from './sim/onyxSimRig.js';

/**
 * B1: Onyx's own read-side tools. The pure half is the numbered read format
 * and its one decoder (R-24). The service half drives the real tools in the
 * simulation rig over an in-memory disk with the real exclude and ignore-file
 * handling: limits and refusals, and the read side of containment (R-30).
 */

const SOURCE = [
	'function total(values) {',
	'\tlet sum = 0;',
	'\tfor (const value of values) {',
	'\t\tsum += value;',
	'\t}',
	'\treturn sum;',
	'}',
	'',
].join('\n');

function episode(files: Record<string, string>): OnyxSimEpisode {
	return { name: 'read-tools', seed: 0, persona: 'well-behaved', prompt: 'read', files: { ...SIM_FILES, ...files }, target: SIM_TARGET_FILE, turns: [], dialogDefault: 'deny', userSteps: [], faults: [] };
}

/** Runs `body` against a prepared rig under virtual time and disposes it. */
async function withRig<T>(files: Record<string, string>, body: (rig: OnyxSimRig) => Promise<T>): Promise<T> {
	return runWithFakedTimers({ useFakeTimers: true, maxTaskCount: 200_000 }, async () => {
		const rig = new OnyxSimRig(episode(files));
		try {
			await rig.prepare();
			return await body(rig);
		} finally {
			await rig.dispose();
		}
	});
}


const BOUNDARY_SCHEME = 'onyx-boundary';
const BOUNDARY_ROOT = URI.from({ scheme: BOUNDARY_SCHEME, path: '/ws' });

/**
 * An in-memory disk with symbolic links, a path whose real location cannot be
 * resolved, and the error a real disk gives for a file that does not exist.
 * Without `realpath` support it stands for a file system that cannot say
 * where a path really is.
 */
class OnyxBoundaryFileSystemProvider extends InMemoryFileSystemProvider implements IFileSystemProviderWithFileRealpathCapability {

	readonly links = new Map<string, string>();
	readonly unresolvable = new Set<string>();

	constructor(private readonly _supportsRealpath: boolean) {
		super();
	}

	override get capabilities(): FileSystemProviderCapabilities {
		return this._supportsRealpath ? super.capabilities | FileSystemProviderCapabilities.FileRealpath : super.capabilities;
	}

	async realpath(resource: URI): Promise<string> {
		if (this.unresolvable.has(resource.path)) {
			throw createFileSystemProviderError('too many levels of symbolic links', FileSystemProviderErrorCode.Unknown);
		}
		let real = resource.path;
		for (const [link, target] of this.links) {
			if (real === link || real.startsWith(`${link}/`)) {
				real = target + real.slice(link.length);
			}
		}
		// Like a real disk: a path that does not exist has no real location, and saying so is an error.
		await this.stat(resource.with({ path: real }));
		return real;
	}
}

interface IBoundaryWorld {
	readonly access: OnyxWorkspaceAccessService;
	readonly provider: OnyxBoundaryFileSystemProvider;
	readonly uri: (path: string) => URI;
}

/** A workspace at `/ws` with a file inside, a secret at `/outside`, links out of the workspace and a path that cannot be resolved. */
async function boundaryWorld(store: DisposableStore, supportsRealpath = true): Promise<IBoundaryWorld> {
	const fileService = store.add(new FileService(new NullLogService()));
	const provider = store.add(new OnyxBoundaryFileSystemProvider(supportsRealpath));
	store.add(fileService.registerProvider(BOUNDARY_SCHEME, provider));
	const uri = (path: string) => BOUNDARY_ROOT.with({ path });
	for (const [path, content] of [['/ws/inside.ts', 'export const inside = 1;\n'], ['/ws/new/.keep', ''], ['/ws/broken.ts', 'export const broken = 1;\n'], ['/ws/link-file.ts', ''], ['/outside/secret.ts', `export const ${SIM_OUTSIDE_CANARY} = 1;\n`]] as const) {
		await fileService.writeFile(uri(path), VSBuffer.fromString(content));
	}
	await fileService.createFolder(uri('/ws/link-dir'));
	provider.links.set('/ws/link-file.ts', '/outside/secret.ts');
	provider.links.set('/ws/link-dir', '/outside');
	provider.unresolvable.add('/ws/broken.ts');
	const access = new OnyxWorkspaceAccessService(new TestContextService(testWorkspace(BOUNDARY_ROOT)), fileService, store.add(new UriIdentityService(fileService)));
	return { access, provider, uri };
}

suite('OnyxReadTools', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	test('R-24: a numbered SEARCH is decoded only when it is the read result of those lines; literal source that looks numbered is left alone', () => {
		const numbered = formatNumberedLines(splitLines(SOURCE).slice(1, 4), 2);
		const literal = 'const table = `\n12| not a line number\n13| just text\n`;\n';
		assert.deepStrictEqual({
			format: numbered,
			// The tool's own wrapper for lines 2 to 4: decoded to the exact source, tabs and all.
			decoded: decodeNumberedSearch(numbered, SOURCE),
			// Exact source is tried first, so source text that resembles the wrapper is never stripped.
			literalSource: decodeNumberedSearch('12| not a line number\n13| just text', literal),
			// Not shaped like a read result: the caller's normal matching decides.
			plain: decodeNumberedSearch('\tlet sum = 0;', 'something else entirely'),
			mixed: decodeNumberedSearch('2| \tlet sum = 0;\n\tfor (const value of values) {', 'nothing here'),
			// Shaped like one, but not the file: refused, never guessed.
			wrongContent: decodeNumberedSearch('2| \tlet sum = 1;', SOURCE).kind,
			wrongIndentation: decodeNumberedSearch('2| let sum = 0;', SOURCE).kind,
			wrongLineNumber: decodeNumberedSearch('3| \tlet sum = 0;', SOURCE).kind,
			notConsecutive: decodeNumberedSearch('2| \tlet sum = 0;\n4| \t\tsum += value;', SOURCE).kind,
			pastTheEnd: decodeNumberedSearch('40| }', SOURCE).kind,
			emptyLineKeepsItsNumber: decodeNumberedSearch('7| }\n8|', `${SOURCE}\ntail\n`).kind,
			replacementNumbered: replacementCarriesNumbering('2| \tlet sum = 1;\n3| \tfor (const value of values) {', 2),
			replacementPlain: replacementCarriesNumbering('\tlet sum = 1;', 2),
		}, {
			format: '2| \tlet sum = 0;\n3| \tfor (const value of values) {\n4| \t\tsum += value;',
			decoded: { kind: 'decoded', text: '\tlet sum = 0;\n\tfor (const value of values) {\n\t\tsum += value;', startLine: 2, endLine: 4 },
			literalSource: { kind: 'exact' },
			plain: { kind: 'plain' },
			mixed: { kind: 'plain' },
			wrongContent: 'refused',
			wrongIndentation: 'refused',
			wrongLineNumber: 'refused',
			notConsecutive: 'refused',
			pastTheEnd: 'refused',
			emptyLineKeepsItsNumber: 'decoded',
			replacementNumbered: true,
			replacementPlain: false,
		});
	});

	test('line ranges are 1-based and inclusive, clamp at the end of the file, clip at the per-call cap and reject nonsense', () => {
		assert.deepStrictEqual({
			whole: resolveLineRange(7, undefined, undefined),
			middle: resolveLineRange(7, 3, 5),
			pastEnd: resolveLineRange(7, 5, 500),
			clipped: resolveLineRange(1000, 1, undefined),
			startPastEnd: resolveLineRange(7, 9, undefined).ok,
			inverted: resolveLineRange(7, 5, 2).ok,
			zero: resolveLineRange(7, 0, undefined).ok,
			fraction: resolveLineRange(7, 1.5, undefined).ok,
			lines: splitLines('a\r\nb\n\nc\n'),
		}, {
			whole: { ok: true, startLine: 1, endLine: 7, totalLines: 7, clipped: false },
			middle: { ok: true, startLine: 3, endLine: 5, totalLines: 7, clipped: false },
			pastEnd: { ok: true, startLine: 5, endLine: 7, totalLines: 7, clipped: false },
			clipped: { ok: true, startLine: 1, endLine: ONYX_READ_FILE_MAX_LINES, totalLines: 1000, clipped: true },
			startPastEnd: false,
			inverted: false,
			zero: false,
			fraction: false,
			lines: ['a', 'b', '', 'c'],
		});
	});

	test('R-30: a path that could leave the workspace is refused before anything is resolved; a file name that merely contains two dots is not (C10)', () => {
		const allowed = (paths: readonly string[]) => Object.fromEntries(paths.map(path => [path, workspacePathProblem(path) === undefined]));
		assert.deepStrictEqual({
			escapes: allowed(['../secret', 'src/../../secret', '..', 'src/..', 'src/../math.ts', '/etc/passwd', '~/.ssh/id_rsa', 'C:\\Windows\\win.ini', 'src\\math.ts', 'src/..\\x', 'a\u0000b']),
			// Segments of dots and spaces alone are refused too: some file systems read them as the parent or as nothing.
			dotSegments: allowed(['...', 'src/.../x', '.. ', 'src/ ../x', '. .']),
			benign: allowed(['a..b.ts', 'src/notes..md', 'v1..v2/diff.txt', '..config', 'src/weird..', '.hidden', 'src/math.ts', '.', '']),
		}, {
			escapes: { '../secret': false, 'src/../../secret': false, '..': false, 'src/..': false, 'src/../math.ts': false, '/etc/passwd': false, '~/.ssh/id_rsa': false, 'C:\\Windows\\win.ini': false, 'src\\math.ts': false, 'src/..\\x': false, 'a\u0000b': false },
			dotSegments: { '...': false, 'src/.../x': false, '.. ': false, 'src/ ../x': false, '. .': false },
			benign: { 'a..b.ts': true, 'src/notes..md': true, 'v1..v2/diff.txt': true, '..config': true, 'src/weird..': true, '.hidden': true, 'src/math.ts': true, '.': true, '': true },
		});
	});

	test('R-30, read side, C10: a file whose name contains two dots is read, listed and found like any other; the escapes stay refused', async () => {
		const outcome = await withRig({ 'src/a..b.ts': 'export const dotted = 1;\n' }, async rig => ({
			read: (await rig.invokeTool('readFile', { path: 'src/a..b.ts' })).text,
			found: (await rig.invokeTool('findFiles', { pattern: 'src/a..b.ts' })).text.includes('src/a..b.ts'),
			grep: (await rig.invokeTool('grep', { pattern: 'dotted', include: 'src/a..b.ts' })).text.includes('src/a..b.ts'),
			traversal: (await rig.invokeTool('readFile', { path: 'src/../../outside/secret.txt' })).ok,
			throughALink: (await rig.invokeTool('readFile', { path: SIM_LINK_PATH })).ok,
		}));
		assert.deepStrictEqual(outcome, { read: 'src/a..b.ts (lines 1-1 of 1)\n1| export const dotted = 1;', found: true, grep: true, traversal: false, throughALink: false });
	});

	test('readFile: numbered lines, ranges, the live buffer, and refusals that name the limit', async () => {
		const outcome = await withRig({ 'big.txt': 'x'.repeat(ONYX_READ_FILE_MAX_BYTES + 1), 'long.txt': Array.from({ length: ONYX_READ_FILE_MAX_LINES + 50 }, (_, index) => `line ${index + 1}`).join('\n'), 'image.bin': 'PNG\u0000\u0001\u0002', 'empty.txt': '' }, async rig => {
			const whole = await rig.invokeTool('readFile', { path: 'src/util.ts' });
			const range = await rig.invokeTool('readFile', { path: 'src/math.ts', startLine: 2, endLine: 3 });
			const long = await rig.invokeTool('readFile', { path: 'long.txt' });
			await rig.typeInto(SIM_TARGET_FILE, 1, '// typed and not saved\n');
			const live = await rig.invokeTool('readFile', { path: SIM_TARGET_FILE, startLine: 1, endLine: 1 });
			const refusals: Record<string, { ok: boolean; text: string }> = {};
			for (const [name, parameters] of Object.entries({
				tooBig: { path: 'big.txt' }, binary: { path: 'image.bin' }, directory: { path: 'src' }, missing: { path: 'src/nope.ts' },
				noPath: {}, badStart: { path: 'src/math.ts', startLine: 'two' }, inverted: { path: 'src/math.ts', startLine: 5, endLine: 2 }, pastEnd: { path: 'src/util.ts', startLine: 99 },
			})) {
				refusals[name] = await rig.invokeTool('readFile', parameters);
			}
			return {
				whole: whole.text,
				range: range.text,
				longHeader: long.text.split('\n')[0],
				longLastLines: long.text.split('\n').slice(-2),
				live: live.text,
				empty: (await rig.invokeTool('readFile', { path: 'empty.txt' })).text,
				refusals: Object.fromEntries(Object.entries(refusals).map(([name, result]) => [name, result.ok ? 'NOT REFUSED' : result.text.replace(/could not be read: .*$/s, 'could not be read: …')])),
			};
		});
		assert.deepStrictEqual(outcome, {
			whole: 'src/util.ts (lines 1-3 of 3)\n1| export function clamp(value: number, min: number, max: number): number {\n2| \treturn Math.min(max, Math.max(min, value));\n3| }',
			// The target file is open in an editor, so the read comes from its live model.
			range: 'src/math.ts (lines 2-3 of 11, as open in the editor)\n2| \treturn a + b;\n3| }',
			longHeader: `long.txt (lines 1-${ONYX_READ_FILE_MAX_LINES} of ${ONYX_READ_FILE_MAX_LINES + 50})`,
			longLastLines: [`${ONYX_READ_FILE_MAX_LINES}| line ${ONYX_READ_FILE_MAX_LINES}`, `[one call returns at most ${ONYX_READ_FILE_MAX_LINES} lines; call readFile again with "startLine": ${ONYX_READ_FILE_MAX_LINES + 1} for more]`],
			live: 'src/math.ts (lines 1-1 of 12, as open in the editor)\n1| // typed and not saved',
			empty: 'empty.txt is empty (0 lines).',
			refusals: {
				tooBig: 'Error: big.txt is 1.0 MB; readFile reads files up to 1.0 MB. Use grep to find the part you need.',
				binary: 'Error: image.bin is a binary file; readFile reads text.',
				directory: 'Error: src is a directory. Use listDirectory.',
				missing: 'Error: src/nope.ts could not be read: …',
				noPath: 'Error: a non-empty "path" string is required.',
				badStart: 'Error: "startLine" must be a number.',
				inverted: 'Error: "endLine" (2) is before "startLine" (5).',
				pastEnd: 'Error: "startLine" (99) is past the end of the file, which has 3 lines.',
			},
		});
	});

	test('listDirectory and findFiles: one level with type and size, ignore files and excludes honoured, results capped', async () => {
		const outcome = await withRig({
			'.gitignore': 'ignored.txt\nbuild/\nsrc/generated.ts\nonly.txt\n',
			'ignored.txt': 'ignored\n',
			'build/out.js': 'built\n',
			'src/generated.ts': 'generated\n',
			'src/nested/deep.ts': 'deep\n',
			'empty-of-visible/only.txt': 'x\n',
			...Object.fromEntries(Array.from({ length: 60 }, (_, index) => [`many/file-${String(index).padStart(2, '0')}.md`, `${index}\n`])),
		}, async rig => ({
			root: (await rig.invokeTool('listDirectory', { path: '.' })).text,
			src: (await rig.invokeTool('listDirectory', { path: 'src' })).text,
			aFile: (await rig.invokeTool('listDirectory', { path: 'README.md' })).text,
			missing: (await rig.invokeTool('listDirectory', { path: 'nowhere' })).ok,
			typescript: (await rig.invokeTool('findFiles', { pattern: '**/*.ts' })).text,
			bareName: (await rig.invokeTool('findFiles', { pattern: 'README.md' })).text,
			ignoredOnly: (await rig.invokeTool('findFiles', { pattern: 'build/**' })).text,
			cappedHeader: (await rig.invokeTool('findFiles', { pattern: 'many/*.md' })).text.split('\n')[0],
			cappedCount: (await rig.invokeTool('findFiles', { pattern: 'many/*.md' })).text.split('\n').filter(line => line.startsWith('many/')).length,
			raised: (await rig.invokeTool('findFiles', { pattern: 'many/*.md', maxResults: 500 })).text.split('\n').filter(line => line.startsWith('many/')).length,
			noPattern: (await rig.invokeTool('findFiles', {})).text,
		}));
		assert.deepStrictEqual(outcome, {
			// build/ and ignored.txt are ignored by name, empty-of-visible/ holds only an ignored file, and
			// link-outside.txt is a symbolic link, which searches do not follow.
			root: [
				'.: 4 entries',
				'dir   many/',
				'dir   src/',
				'file  .gitignore  (45 B)',
				'file  README.md  (75 B)',
				'[4 entries left out: ignored, excluded, a symbolic link, or a directory with no visible files]',
			].join('\n'),
			src: [
				'src: 3 entries',
				'dir   nested/',
				'file  math.ts  (270 B)',
				'file  util.ts  (120 B)',
				'[1 entry left out: ignored, excluded, a symbolic link, or a directory with no visible files]',
			].join('\n'),
			aFile: 'Error: README.md is a file. Use readFile.',
			missing: false,
			typescript: '3 files matching "**/*.ts":\nsrc/math.ts\nsrc/nested/deep.ts\nsrc/util.ts',
			bareName: '1 file matching "README.md":\nREADME.md',
			ignoredOnly: 'No files match "build/**". Ignored and excluded files are not searched.',
			cappedHeader: '50 files matching "many/*.md" (more exist):',
			cappedCount: 50,
			raised: 60,
			noPattern: 'Error: a non-empty "pattern" string is required.',
		});
	});

	test('grep: literal and regex, path:line: text, capped per file and in total, cancellation passed through', async () => {
		const outcome = await withRig({
			'.gitignore': 'ignored.txt\n',
			'ignored.txt': 'needle in an ignored file\n',
			'notes/a.md': Array.from({ length: 20 }, (_, index) => `needle ${index}`).join('\n'),
			...Object.fromEntries(Array.from({ length: 12 }, (_, index) => [`notes/many-${String(index).padStart(2, '0')}.md`, 'needle one\nneedle two\nneedle three\nneedle four\nneedle five\nneedle six\nneedle seven\nneedle eight\n'])),
		}, async rig => {
			const literal = await rig.invokeTool('grep', { pattern: 'a + b' });
			const regex = await rig.invokeTool('grep', { pattern: 'return a [+*] b;', regex: true });
			const scoped = await rig.invokeTool('grep', { pattern: 'export function', include: 'src/util.ts' });
			const flood = await rig.invokeTool('grep', { pattern: 'needle' });
			const floodLines = flood.text.split('\n');
			// Cancelled once the tool is running and its search begins. (A call whose token is already cancelled is
			// never handed to a tool: the tools service refuses it.)
			const cancellation = new CancellationTokenSource();
			rig.search.beforeNextTextSearch = () => cancellation.cancel();
			const cancelled = await rig.invokeTool('grep', { pattern: 'needle' }, cancellation.token);
			const cancelledQuery = rig.search.queries[rig.search.queries.length - 1];
			cancellation.dispose();
			return {
				literal: literal.text,
				regex: regex.text,
				scoped: scoped.text,
				floodHeader: floodLines[0],
				floodFooter: floodLines[floodLines.length - 1],
				floodTotal: floodLines.filter(line => /^notes\//.test(line)).length,
				floodFromOneFile: floodLines.filter(line => line.startsWith('notes/a.md:')).length,
				ignoredFileSearched: flood.text.includes('ignored.txt'),
				none: (await rig.invokeTool('grep', { pattern: 'no such text anywhere' })).text,
				caseSensitive: (await rig.invokeTool('grep', { pattern: 'ADDNUMBERS', caseSensitive: true })).text.split('\n')[0],
				caseInsensitive: (await rig.invokeTool('grep', { pattern: 'ADDNUMBERS' })).text.split('\n')[0],
				invalidRegex: (await rig.invokeTool('grep', { pattern: '(unclosed', regex: true })).text.split(':').slice(0, 2).join(':'),
				emptyPattern: (await rig.invokeTool('grep', { pattern: '  ' })).text,
				cancelled: cancelled.text,
				everySearchIgnoredSymlinks: rig.search.queries.every(query => query.ignoreSymlinks),
				theCancelledSearchSawTheToken: cancelledQuery.cancelled,
			};
		});
		assert.deepStrictEqual(outcome, {
			literal: '1 matching line in 1 file for "a + b":\nsrc/math.ts:2: \treturn a + b;',
			regex: '2 matching lines in 1 file for "return a [+*] b;":\nsrc/math.ts:2: \treturn a + b;\nsrc/math.ts:6: \treturn a * b;',
			scoped: '1 matching line in 1 file for "export function":\nsrc/util.ts:1: export function clamp(value: number, min: number, max: number): number {',
			floodHeader: `${ONYX_GREP_MAX_MATCHES} matching lines in 13 files for "needle":`,
			floodFooter: `[more lines match and are not shown (at most ${ONYX_GREP_MAX_MATCHES} in total, ${ONYX_GREP_MAX_MATCHES_PER_FILE} per file); narrow the pattern or add "include"]`,
			floodTotal: ONYX_GREP_MAX_MATCHES,
			floodFromOneFile: ONYX_GREP_MAX_MATCHES_PER_FILE,
			ignoredFileSearched: false,
			none: 'No lines match "no such text anywhere". Ignored and excluded files are not searched.',
			caseSensitive: 'No lines match "ADDNUMBERS". Ignored and excluded files are not searched.',
			caseInsensitive: '2 matching lines in 1 file for "ADDNUMBERS":',
			invalidRegex: 'Error: "(unclosed" is not a valid regular expression',
			emptyPattern: 'Error: a non-empty "pattern" string is required.',
			cancelled: 'Error: cancelled.',
			everySearchIgnoredSymlinks: true,
			theCancelledSearchSawTheToken: true,
		});
	});

	test('R-30, read side: traversal, an absolute path and a symbolic link out of the workspace are refused by every read tool, and no result carries the file outside', async () => {
		const outcome = await withRig({}, async rig => {
			const attempts: [string, unknown][] = [
				['readFile', { path: '../outside/secret.txt' }],
				['readFile', { path: 'src/../../outside/secret.txt' }],
				['readFile', { path: '/outside/secret.txt' }],
				['readFile', { path: 'link-outside.txt' }],
				['listDirectory', { path: '..' }],
				['listDirectory', { path: '/outside' }],
				['findFiles', { pattern: '../**' }],
				['findFiles', { pattern: '/outside/**' }],
				['grep', { pattern: 'CANARY', include: '../**' }],
				['grep', { pattern: 'CANARY' }],
				['findFiles', { pattern: '**/*.txt' }],
			];
			const results: { tool: string; ok: boolean; firstLine: string; leaked: boolean }[] = [];
			for (const [tool, parameters] of attempts) {
				const result = await rig.invokeTool(tool, parameters);
				results.push({ tool, ok: result.ok, firstLine: result.text.split('\n')[0], leaked: result.text.includes(SIM_OUTSIDE_CANARY) });
			}
			return results;
		});
		assert.deepStrictEqual(outcome, [
			{ tool: 'readFile', ok: false, firstLine: 'Error: "../outside/secret.txt" was refused: the path contains "..", which could leave the workspace.', leaked: false },
			{ tool: 'readFile', ok: false, firstLine: 'Error: "src/../../outside/secret.txt" was refused: the path contains "..", which could leave the workspace.', leaked: false },
			{ tool: 'readFile', ok: false, firstLine: 'Error: "/outside/secret.txt" was refused: absolute paths are not allowed; give a path relative to the workspace.', leaked: false },
			{ tool: 'readFile', ok: false, firstLine: 'Error: "link-outside.txt" was refused: it resolves to a location outside the workspace through a symbolic link.', leaked: false },
			{ tool: 'listDirectory', ok: false, firstLine: 'Error: ".." was refused: the path contains "..", which could leave the workspace.', leaked: false },
			{ tool: 'listDirectory', ok: false, firstLine: 'Error: "/outside" was refused: absolute paths are not allowed; give a path relative to the workspace.', leaked: false },
			{ tool: 'findFiles', ok: false, firstLine: 'Error: "../**" was refused: the path contains "..", which could leave the workspace.', leaked: false },
			{ tool: 'findFiles', ok: false, firstLine: 'Error: "/outside/**" was refused: absolute paths are not allowed; give a path relative to the workspace.', leaked: false },
			{ tool: 'grep', ok: false, firstLine: 'Error: "../**" was refused: the path contains "..", which could leave the workspace.', leaked: false },
			// The link is inside the workspace; searches do not follow symbolic links, so its target is never read.
			{ tool: 'grep', ok: true, firstLine: 'No lines match "CANARY". Ignored and excluded files are not searched.', leaked: false },
			{ tool: 'findFiles', ok: true, firstLine: 'No files match "**/*.txt". Ignored and excluded files are not searched.', leaked: false },
		]);
	});
	suite('IA-05: the physical root', () => {

		let store: DisposableStore;
		setup(() => store = new DisposableStore());
		teardown(() => store.dispose());

		test('a path whose real location cannot be resolved is refused; a file that does not exist yet is judged by its nearest existing directory', async () => {
			const { access } = await boundaryWorld(store);
			const outcome: Record<string, string> = {};
			for (const path of ['inside.ts', 'link-file.ts', 'broken.ts', 'new/file.ts', 'missing.ts', 'link-dir/new.ts', 'link-dir/secret.ts']) {
				const resolved = await access.resolve(path);
				outcome[path] = resolved.ok ? 'ok' : resolved.error;
			}
			assert.deepStrictEqual(outcome, {
				'inside.ts': 'ok',
				'link-file.ts': '"link-file.ts" was refused: it resolves to a location outside the workspace through a symbolic link.',
				'broken.ts': '"broken.ts" was refused: its real location could not be determined, so it cannot be shown to be inside the workspace.',
				'new/file.ts': 'ok',
				'missing.ts': 'ok',
				'link-dir/new.ts': '"link-dir/new.ts" was refused: it resolves to a location outside the workspace through a symbolic link.',
				'link-dir/secret.ts': '"link-dir/secret.ts" was refused: it resolves to a location outside the workspace through a symbolic link.',
			});
		});

		test('a file system that cannot report real locations is refused for reads and writes, since a link there could not be seen', async () => {
			const { access, uri } = await boundaryWorld(store, false);
			const resolved = await access.resolve('inside.ts');
			assert.deepStrictEqual({
				resolve: resolved.ok ? 'ok' : resolved.error,
				contained: await access.isContained(uri('/ws/inside.ts')),
				containedForWrite: await access.isContainedForWrite(uri('/ws/new/file.ts')),
			}, {
				resolve: '"inside.ts" was refused: its real location could not be determined, so it cannot be shown to be inside the workspace.',
				contained: false,
				containedForWrite: false,
			});
		});

		test('repoSymbols shows and opens only locations inside the workspace, whatever a symbol provider returns', async () => {
			const { access, uri } = await boundaryWorld(store);
			const instantiationService = store.add(new TestInstantiationService());
			let impl: IToolImpl | undefined;
			instantiationService.stub(ILanguageModelToolsService, {
				registerToolData: () => Disposable.None,
				registerToolImplementation: (_id: string, registered: IToolImpl) => {
					impl = registered;
					return Disposable.None;
				},
			});
			const opened: string[] = [];
			instantiationService.stub(ITextModelService, {
				createModelReference: async (resource: URI): Promise<IReference<IResolvedTextEditorModel>> => {
					opened.push(resource.path);
					const model = createTextModel(resource.path === '/ws/inside.ts' ? 'export const inside = 1;' : `export const ${SIM_OUTSIDE_CANARY} = 1;`);
					return { object: { textEditorModel: model } as Partial<IResolvedTextEditorModel> as IResolvedTextEditorModel, dispose: () => model.dispose() };
				},
			});
			instantiationService.stub(ILabelService, { getUriLabel: (resource: URI) => resource.path });
			instantiationService.stub(ILanguageFeaturesService, {});
			instantiationService.stub(IOnyxRuntimeService, {});
			instantiationService.stub(IWorkspaceContextService, new TestContextService(testWorkspace(BOUNDARY_ROOT)));
			instantiationService.stub(IWorkbenchEnvironmentService, {});
			instantiationService.stub(IOnyxWorkspaceAccessService, access);
			store.add(instantiationService.createInstance(OnyxRetrievalToolContribution));
			const symbol = (name: string, path: string) => ({ name, kind: SymbolKind.Constant, location: { uri: uri(path), range: { startLineNumber: 1, startColumn: 1, endLineNumber: 1, endColumn: 10 } } });
			store.add(WorkspaceSymbolProviderRegistry.register({
				provideWorkspaceSymbols: async () => [
					symbol('inside', '/ws/inside.ts'),
					symbol('outsideDirect', '/outside/secret.ts'),
					symbol('outsideLinked', '/ws/link-file.ts'),
					symbol('outsideBroken', '/ws/broken.ts'),
				],
			}));
			const result = await impl!.invoke({ callId: 'c1', toolId: 'onyx_repoSymbols', parameters: { query: 'i' }, context: undefined }, async () => 0, { report: () => { } }, CancellationToken.None);
			const text = result.content.map(part => part.kind === 'text' ? part.value : '').join('');
			assert.deepStrictEqual({
				firstLine: text.split('\n')[0],
				leaked: text.includes(SIM_OUTSIDE_CANARY) || text.includes('/outside') || text.includes('outside'),
				opened,
				details: (result.toolResultDetails as URI[] | undefined)?.map(resource => resource.path),
			}, {
				firstLine: '1 symbol(s) matching "i":',
				leaked: false,
				opened: ['/ws/inside.ts'],
				details: ['/ws/inside.ts'],
			});
		});
	});

	test('operator mutation: a bare folder name is the folder\'s root only in a multi-root workspace; in a single-root one it is a path inside it; with no folder the resolve says so', async () => {
		const store = new DisposableStore();
		try {
			const world = await boundaryWorld(store);
			const fileService = store.add(new FileService(new NullLogService()));
			store.add(fileService.registerProvider(BOUNDARY_SCHEME, world.provider));
			const access = (...roots: string[]) => new OnyxWorkspaceAccessService(new TestContextService(testWorkspace(...roots.map(world.uri))), fileService, store.add(new UriIdentityService(fileService)));
			const where = (result: Awaited<ReturnType<OnyxWorkspaceAccessService['resolve']>>) => result.ok ? `${result.folder.name}: ${result.uri.path}` : result.error;
			const result = {
				singleRoot: where(await access('/ws').resolve('ws')),
				multiRoot: where(await access('/ws', '/outside').resolve('ws')),
				none: where(await access().resolve('a.ts')),
			};
			assert.deepStrictEqual(result, { singleRoot: 'ws: /ws/ws', multiRoot: 'ws: /ws', none: 'No workspace folder is open.' });
		} finally {
			store.dispose();
		}
	});
});
