/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { IJSONSchema } from '../../../../base/common/jsonSchema.js';
import { ONYX_EDIT_CALL_MAX_EDITS } from './onyxChangeSet.js';
import { ONYX_FIND_DEFAULT_RESULTS, ONYX_FIND_MAX_RESULTS } from './onyxReadTools.js';

/** How many symbol matches `repoSymbols` returns by default and at most. */
export const ONYX_REPO_SYMBOLS_DEFAULT_RESULTS = 8;
export const ONYX_REPO_SYMBOLS_MAX_RESULTS = 20;
/** How many documents `docs` returns by default and at most. */
export const ONYX_DOCS_DEFAULT_RESULTS = 4;
export const ONYX_DOCS_MAX_RESULTS = 8;

export const ONYX_EDIT_FILE_INPUT_SCHEMA: IJSONSchema = {
	type: 'object',
	properties: {
		path: { type: 'string', description: 'Workspace-relative path of the file, e.g. "src/app.ts".' },
		search: { type: 'string', description: 'The exact existing lines to replace. Empty when creating a new file.' },
		replace: { type: 'string', description: 'The lines to put in their place, or the full content of a new file.' },
		edits: {
			type: 'array',
			description: 'Several edits to this one file, instead of "search" and "replace". Each is placed exactly like a single edit, in order.',
			maxItems: ONYX_EDIT_CALL_MAX_EDITS,
			items: {
				type: 'object',
				properties: {
					search: { type: 'string', description: 'The exact existing lines to replace.' },
					replace: { type: 'string', description: 'The lines to put in their place.' },
				},
				required: ['search', 'replace'],
			},
		},
	},
	required: ['path'],
};

export const ONYX_TERMINAL_INPUT_SCHEMA: IJSONSchema = {
	type: 'object',
	properties: {
		command: { type: 'string', description: 'The shell command to run, e.g. "npm test". Non-interactive commands only.' },
		cwd: { type: 'string', description: 'Directory to run in, relative to the workspace root, e.g. "packages/app". Must be inside the workspace. Default: the workspace root.' },
		timeoutSeconds: { type: 'number', description: 'Kill the command after this many seconds (default 60, max 600).' },
	},
	required: ['command'],
};

export const ONYX_MEMORY_INPUT_SCHEMA: IJSONSchema = {
	type: 'object',
	properties: {
		note: { type: 'string', description: 'The fact to remember, as one concise sentence.' },
	},
	required: ['note'],
};

export const ONYX_READ_FILE_INPUT_SCHEMA: IJSONSchema = {
	type: 'object',
	properties: {
		path: { type: 'string', description: 'Workspace-relative path of the file, e.g. "src/app.ts".' },
		startLine: { type: 'number', description: 'First line to return, 1-based. Defaults to 1.' },
		endLine: { type: 'number', description: 'Last line to return, inclusive. Defaults to the end of the file.' },
	},
	required: ['path'],
};

export const ONYX_RETRIEVAL_INPUT_SCHEMA: IJSONSchema = {
	type: 'object',
	properties: {
		query: { type: 'string', description: 'Symbol name or prefix to search for, e.g. "AgentLoop" or "invokeTool".' },
		maxResults: { type: 'number', description: `How many matches to return (default ${ONYX_REPO_SYMBOLS_DEFAULT_RESULTS}, max ${ONYX_REPO_SYMBOLS_MAX_RESULTS}).` },
		expand: { type: 'boolean', description: 'Also report the call graph of the best match: which functions call it and which it calls, each with file and line. Use when you need to understand how a symbol is used before changing it.' },
	},
	required: ['query'],
};

export const ONYX_PLAYBOOK_INPUT_SCHEMA: IJSONSchema = {
	type: 'object',
	properties: {
		name: { type: 'string', description: 'The playbook\'s name, exactly as listed.' },
	},
	required: ['name'],
};

export const ONYX_DEBUG_INPUT_SCHEMA: IJSONSchema = { type: 'object', properties: {} };

export const ONYX_DOCS_INPUT_SCHEMA: IJSONSchema = {
	type: 'object',
	properties: {
		query: { type: 'string', description: 'What to look up, e.g. "express middleware error handling".' },
		maxResults: { type: 'number', description: `How many documents to return (default ${ONYX_DOCS_DEFAULT_RESULTS}, max ${ONYX_DOCS_MAX_RESULTS}).` },
	},
	required: ['query'],
};

export const ONYX_FIND_FILES_INPUT_SCHEMA: IJSONSchema = {
	type: 'object',
	properties: {
		pattern: { type: 'string', description: 'Glob pattern matched against workspace-relative paths, e.g. "**/*.ts".' },
		maxResults: { type: 'number', description: `How many paths to return (default ${ONYX_FIND_DEFAULT_RESULTS}, max ${ONYX_FIND_MAX_RESULTS}).` },
	},
	required: ['pattern'],
};

export const ONYX_GREP_INPUT_SCHEMA: IJSONSchema = {
	type: 'object',
	properties: {
		pattern: { type: 'string', description: 'The text to search for. A literal string unless "regex" is true.' },
		regex: { type: 'boolean', description: 'Treat "pattern" as a regular expression. Default false.' },
		caseSensitive: { type: 'boolean', description: 'Match case exactly. Default false.' },
		include: { type: 'string', description: 'Glob limiting which files are searched, e.g. "src/**/*.ts".' },
	},
	required: ['pattern'],
};

export const ONYX_LIST_DIRECTORY_INPUT_SCHEMA: IJSONSchema = {
	type: 'object',
	properties: {
		path: { type: 'string', description: 'Workspace-relative directory path, e.g. "src". Use "." for the workspace root.' },
	},
	required: ['path'],
};

/** Every input schema Onyx advertises on its own tools, keyed by the name the model sees. */
export const ONYX_OWN_TOOL_INPUT_SCHEMAS = {
	debugState: ONYX_DEBUG_INPUT_SCHEMA,
	docs: ONYX_DOCS_INPUT_SCHEMA,
	editFile: ONYX_EDIT_FILE_INPUT_SCHEMA,
	findFiles: ONYX_FIND_FILES_INPUT_SCHEMA,
	grep: ONYX_GREP_INPUT_SCHEMA,
	listDirectory: ONYX_LIST_DIRECTORY_INPUT_SCHEMA,
	playbook: ONYX_PLAYBOOK_INPUT_SCHEMA,
	readFile: ONYX_READ_FILE_INPUT_SCHEMA,
	remember: ONYX_MEMORY_INPUT_SCHEMA,
	repoSymbols: ONYX_RETRIEVAL_INPUT_SCHEMA,
	terminal: ONYX_TERMINAL_INPUT_SCHEMA,
} as const;
