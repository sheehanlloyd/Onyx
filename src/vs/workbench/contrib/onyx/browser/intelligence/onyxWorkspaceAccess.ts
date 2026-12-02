/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { URI } from '../../../../../base/common/uri.js';
import { FileOperationResult, IFileService, toFileOperationResult } from '../../../../../platform/files/common/files.js';
import { createDecorator } from '../../../../../platform/instantiation/common/instantiation.js';
import { IUriIdentityService } from '../../../../../platform/uriIdentity/common/uriIdentity.js';
import { IWorkspaceContextService, IWorkspaceFolder } from '../../../../../platform/workspace/common/workspace.js';
import { normalizeWorkspaceRelativePath, qualifyWorkspacePath, resolveWorkspacePath, workspacePathProblem } from '../../common/onyxWorkspacePaths.js';

export const IOnyxWorkspaceAccessService = createDecorator<IOnyxWorkspaceAccessService>('onyxWorkspaceAccessService');

export type OnyxResolvedWorkspacePath =
	| { readonly ok: true; readonly uri: URI; readonly folder: IWorkspaceFolder; readonly relativePath: string; readonly qualifiedPath: string }
	| { readonly ok: false; readonly error: string };

/**
 * The one place a path that a model supplied becomes a URI the read tools may
 * touch (B1, I-07 on the read side, R-30). It refuses an absolute path, a
 * parent-directory segment and a backslash before resolving anything, and
 * after resolving it refuses a path whose real location is outside the
 * workspace folder, which is how a symbolic link escapes.
 *
 * Containment is decided on real locations, never assumed (IA-05). A path
 * whose real location cannot be resolved is refused, with one exception: a
 * file that does not exist yet, which is judged by the real location of the
 * nearest directory above it that does exist. A file system that cannot
 * report real locations at all (a provider without real-path support, such
 * as a virtual or in-memory workspace) is refused for every path: a link
 * there could not be seen, so nothing could be shown to be inside.
 */
export interface IOnyxWorkspaceAccessService {
	readonly _serviceBrand: undefined;
	/** Resolves a workspace-relative (multi-root: folder-qualified) path. The empty path and `.` are the first folder's root. */
	resolve(path: string): Promise<OnyxResolvedWorkspacePath>;
	/** The path a model is shown for a URI inside the workspace, or `undefined` for one outside it. */
	qualify(uri: URI): string | undefined;
	/** Whether a URI that a search returned really lies inside the workspace, following symbolic links. */
	isContained(uri: URI): Promise<boolean>;
	/**
	 * Whether writing to a URI stays inside the workspace (R-30, write side).
	 * A file to be written may not exist yet, and a file that does not exist
	 * has no real location of its own: what decides is the real location of
	 * the nearest directory above it that does exist. A new file inside a
	 * directory that is a link out of the workspace is outside it.
	 */
	isContainedForWrite(uri: URI): Promise<boolean>;
}

export class OnyxWorkspaceAccessService implements IOnyxWorkspaceAccessService {

	declare readonly _serviceBrand: undefined;

	constructor(
		@IWorkspaceContextService protected readonly _workspaceService: IWorkspaceContextService,
		@IFileService private readonly _fileService: IFileService,
		@IUriIdentityService private readonly _uriIdentityService: IUriIdentityService,
	) { }

	async resolve(path: string): Promise<OnyxResolvedWorkspacePath> {
		const problem = workspacePathProblem(path);
		if (problem) {
			return { ok: false, error: `"${path}" was refused: ${problem}.` };
		}
		const folders = this._workspaceService.getWorkspace().folders;
		if (folders.length === 0) {
			return { ok: false, error: 'No workspace folder is open.' };
		}
		const normalized = normalizeWorkspaceRelativePath(path);
		const folderRefs = folders.map(folder => ({ name: folder.name, index: folder.index }));
		const resolved = resolveWorkspacePath(folderRefs, normalized);
		const folder = resolved ? folders.find(candidate => candidate.index === resolved.folderIndex) : undefined;
		if (!resolved || !folder) {
			return { ok: false, error: `"${path}" is not inside the workspace.` };
		}
		// In a multi-root workspace a bare folder name is that folder's root.
		const relativePath = folders.length > 1 && resolved.relativePath === folder.name && normalized === folder.name ? '' : resolved.relativePath;
		const uri = relativePath ? folder.toResource(relativePath) : folder.uri;
		if (!this._uriIdentityService.extUri.isEqualOrParent(uri, folder.uri)) {
			return { ok: false, error: `"${path}" is not inside the workspace.` };
		}
		const location = await this._realLocation(uri, folder);
		if (location === 'outside') {
			return { ok: false, error: `"${path}" was refused: it resolves to a location outside the workspace through a symbolic link.` };
		}
		if (location === 'unresolved') {
			return { ok: false, error: `"${path}" was refused: its real location could not be determined, so it cannot be shown to be inside the workspace.` };
		}
		return { ok: true, uri, folder, relativePath, qualifiedPath: qualifyWorkspacePath(folderRefs, folder.index, relativePath) };
	}

	qualify(uri: URI): string | undefined {
		const folder = this._workspaceService.getWorkspaceFolder(uri);
		if (!folder) {
			return undefined;
		}
		const relative = this._uriIdentityService.extUri.relativePath(folder.uri, uri);
		if (relative === undefined) {
			return undefined;
		}
		const folders = this._workspaceService.getWorkspace().folders;
		return qualifyWorkspacePath(folders.map(candidate => ({ name: candidate.name, index: candidate.index })), folder.index, relative);
	}

	async isContained(uri: URI): Promise<boolean> {
		const folder = this._workspaceService.getWorkspaceFolder(uri);
		return !!folder && this._uriIdentityService.extUri.isEqualOrParent(uri, folder.uri) && await this._realLocation(uri, folder) === 'inside';
	}

	async isContainedForWrite(uri: URI): Promise<boolean> {
		const folder = this._workspaceService.getWorkspaceFolder(uri);
		if (!folder || !this._uriIdentityService.extUri.isEqualOrParent(uri, folder.uri)) {
			return false;
		}
		return await this._realLocation(uri, folder) === 'inside';
	}

	/**
	 * Where `uri` really is relative to the real location of `folder`, links
	 * followed. A path that does not exist is judged by the nearest existing
	 * directory above it, up to the folder itself; any other failure to
	 * resolve, and a provider that cannot resolve at all, is `unresolved`.
	 */
	private async _realLocation(uri: URI, folder: IWorkspaceFolder): Promise<'inside' | 'outside' | 'unresolved'> {
		const extUri = this._uriIdentityService.extUri;
		const realFolder = await this._realpath(folder.uri);
		if (!realFolder || realFolder === 'missing') {
			return 'unresolved';
		}
		for (let candidate = uri; ; candidate = extUri.dirname(candidate)) {
			const real = await this._realpath(candidate);
			if (real === 'missing') {
				// Nothing there yet: what decides is the directory it would be created in.
				if (extUri.isEqual(candidate, folder.uri) || !extUri.isEqualOrParent(candidate, folder.uri)) {
					return 'unresolved';
				}
				continue;
			}
			if (!real) {
				return 'unresolved';
			}
			return extUri.isEqualOrParent(real, realFolder) ? 'inside' : 'outside';
		}
	}

	/** The real location of `uri`; `'missing'` when nothing is there, `undefined` when it cannot be resolved. */
	private async _realpath(uri: URI): Promise<URI | 'missing' | undefined> {
		try {
			return await this._fileService.realpath(uri);
		} catch (error) {
			return error instanceof Error && toFileOperationResult(error) === FileOperationResult.FILE_NOT_FOUND ? 'missing' : undefined;
		}
	}
}
