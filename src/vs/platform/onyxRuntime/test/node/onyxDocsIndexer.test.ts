/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import * as fs from 'fs';
import { tmpdir } from 'os';
import { join } from '../../../../base/common/path.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { OnyxDocsIndexer } from '../../node/onyxDocsIndexer.js';

/**
 * The documentation mirror reads only what is physically inside the workspace
 * root (IA-05). A dependency's manifest chooses its own declaration file, a
 * package README can be a symbolic link, and a workspace file can become one
 * after it was indexed: each is followed to its real location, and a real
 * location outside the root is never read.
 */
suite('OnyxDocsIndexer', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	const OUTSIDE = 'outsidecanaryword';

	async function withTree<T>(body: (root: string, outside: string, persistPath: string) => Promise<T>): Promise<T> {
		const base = await fs.promises.mkdtemp(join(tmpdir(), 'onyx-docs-test-'));
		try {
			const root = join(base, 'workspace');
			const outside = join(base, 'outside');
			await fs.promises.mkdir(outside, { recursive: true });
			return await body(root, outside, join(base, 'state', 'docs.json'));
		} finally {
			await fs.promises.rm(base, { recursive: true, force: true });
		}
	}

	async function write(path: string, content: string): Promise<void> {
		await fs.promises.mkdir(join(path, '..'), { recursive: true });
		await fs.promises.writeFile(path, content);
	}

	test('IA-05: a dependency whose manifest points its types outside the root, a README that links outside, and a workspace file replaced by such a link are not read; files inside still are', () => withTree(async (root, outside, persistPath) => {
		await write(join(outside, 'secret.d.ts'), `/** ${OUTSIDE} declaration text. */\nexport declare function secret(): void;\n`);
		await write(join(outside, 'secret.md'), `# Secret\n\n${OUTSIDE} readme text.\n`);
		await write(join(root, 'docs', 'guide.md'), '# Guide\n\ninsideguideword explains the project.\n');
		await write(join(root, 'docs', 'notes.md'), '# Notes\n\nnotesword lives here.\n');
		// A package whose own declaration is inside its folder: the positive control.
		await write(join(root, 'node_modules', 'good', 'package.json'), JSON.stringify({ name: 'good', types: 'lib/index.d.ts' }));
		await write(join(root, 'node_modules', 'good', 'lib', 'index.d.ts'), '/** insidetypesword is documented. */\nexport declare function good(): void;\n');
		// `types` climbs out of the package, out of node_modules and out of the workspace.
		await write(join(root, 'node_modules', 'climber', 'package.json'), JSON.stringify({ name: 'climber', types: '../../../outside/secret.d.ts' }));
		// The README is a symbolic link to a file outside the workspace.
		await fs.promises.mkdir(join(root, 'node_modules', 'linked'), { recursive: true });
		await fs.promises.symlink(join(outside, 'secret.md'), join(root, 'node_modules', 'linked', 'README.md'));

		const indexer = new OnyxDocsIndexer(root, persistPath);
		try {
			await indexer.ensure();
			const paths = async (query: string) => (await indexer.search(query, 10)).map(hit => hit.path).sort();
			const afterBuild = { outside: await paths(OUTSIDE), guide: await paths('insideguideword'), types: await paths('insidetypesword') };

			// A workspace file that changes into a link out of the workspace: neither an update nor a search reads its target.
			await write(join(outside, 'notes.md'), `# Notes\n\nnotesword ${OUTSIDE} changed text.\n`);
			await fs.promises.rm(join(root, 'docs', 'notes.md'));
			await fs.promises.symlink(join(outside, 'notes.md'), join(root, 'docs', 'notes.md'));
			const snippetsBeforeUpdate = (await indexer.search('notesword', 10)).map(hit => ({ path: hit.path, leaked: hit.snippet.includes(OUTSIDE) }));
			await indexer.update(['docs/notes.md']);
			const afterUpdate = { outside: await paths(OUTSIDE), notes: await paths('notesword') };

			assert.deepStrictEqual({ afterBuild, snippetsBeforeUpdate, afterUpdate }, {
				afterBuild: { outside: [], guide: ['docs/guide.md'], types: ['node_modules/good/lib/index.d.ts'] },
				snippetsBeforeUpdate: [{ path: 'docs/notes.md', leaked: false }],
				afterUpdate: { outside: [], notes: [] },
			});
		} finally {
			indexer.dispose();
		}
	}));
});
