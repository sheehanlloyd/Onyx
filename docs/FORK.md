# What is upstream and what is Onyx




Onyx is a fork of [Code - OSS](https://github.com/microsoft/vscode) with the upstream history preserved. The editor, the extension host, the language features and nearly all of the code in this repository are the work of Microsoft and the upstream contributors, under the MIT licence.

The Onyx part is in [`src/vs/platform/onyxRuntime/`](../src/vs/platform/onyxRuntime), [`src/vs/workbench/contrib/onyx/`](../src/vs/workbench/contrib/onyx), [`extensions/theme-onyx/`](../extensions/theme-onyx), [`extensions/theme-touchstone/`](../extensions/theme-touchstone), [`docs/brand/`](./brand) and [`test/onyx/`](../test/onyx), plus the documents listed above. It was written by Sheehan Lloyd with heavy use of AI coding assistants, and is contributed under the same MIT licence ([LICENSE.txt](../LICENSE.txt)). Which lines were written by a person and which by a tool is not recorded. [REBASE.md](../REBASE.md) lists the upstream files Onyx modifies. Onyx added no third-party dependency to the upstream set.

- **Licence headers.** Onyx's own new files carry the upstream MIT header because the repository's inherited lint rule requires one. The header is a build requirement, not a statement of authorship; [NOTICE.md](../NOTICE.md) records ownership and attribution.
- **The name and the mark.** "Onyx", the word mark, the logo and the application icon are not licensed with the code. Fork the code freely and ship it under your own name ([TRADEMARK.md](./TRADEMARK.md)).
- **Community files** live in `.github/` because the repository root still carries upstream's `CONTRIBUTING.md` and `SECURITY.md`. GitHub looks in `.github/` before the repository root for these files.


