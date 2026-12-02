/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

/**
 * The task families of the easy tier (PREREGISTRATION.md, Amendment 6, A6.2). Every task idea, file,
 * instruction and test here was written for this project; none is taken or adapted from a published
 * benchmark or exercise set. A family is one idea; its variants differ in names, constants and data,
 * chosen by the generator's seed from the family's parameter sets. Bands are fixed by the size of the
 * reference change and checked by the generator: 1, at most 3 changed lines inside one existing
 * function; 2, one function of 4 to 15 lines; 3, 16 to 60 changed lines across several functions.
 */

export type EasyLanguage = 'typescript' | 'python';

export interface IEasyTaskSpec {
	/** The file the task changes, relative to the task's directory. */
	readonly file: string;
	readonly before: string;
	readonly after: string;
	/** Tests of the change: fail before, pass after. */
	readonly changeTest: { readonly file: string; readonly content: string };
	/** Tests of what the change has to keep: pass before and after. */
	readonly keepTest: { readonly file: string; readonly content: string };
	/** The commit message: the task's instruction. */
	readonly subject: string;
	readonly body: string;
}

export interface IEasyFamily {
	readonly name: string;
	readonly band: 1 | 2 | 3;
	readonly language: EasyLanguage;
	/** How many parameter sets it has; the generator picks three. */
	readonly variants: number;
	make(variant: number): IEasyTaskSpec;
}

const tsTest = (module: string, names: readonly string[], body: string) => `import test from 'node:test';
import assert from 'node:assert/strict';
import { ${names.join(', ')} } from './${module}';

${body}
`;

const pyTest = (module: string, names: readonly string[], body: string) => `import unittest

from ${module} import ${names.join(', ')}


class Tests(unittest.TestCase):
${body}


if __name__ == '__main__':
    unittest.main()
`;

const pick = <T,>(list: readonly T[], variant: number): T => list[variant % list.length];

// --- band 1: at most three lines inside one existing function ------------------------------------

const inclusiveRange: IEasyFamily = {
	name: 'inclusive-range', band: 1, language: 'typescript', variants: 4,
	make(variant) {
		const [fn, other] = pick([['stepsBetween', 'sumOf'], ['spanInclusive', 'totalOf'], ['countUpTo', 'addAll'], ['numbersFromTo', 'grandTotal']], variant);
		const before = `/** Whole numbers from \`start\` to \`end\`, ascending. */
export function ${fn}(start: number, end: number): number[] {
	const out: number[] = [];
	for (let value = start; value < end; value++) {
		out.push(value);
	}
	return out;
}

export function ${other}(values: readonly number[]): number {
	let total = 0;
	for (const value of values) {
		total += value;
	}
	return total;
}
`;
		return {
			file: `${fn}.ts`, before, after: before.replace('value < end;', 'value <= end;'),
			changeTest: { file: `${fn}.change.test.ts`, content: tsTest(`${fn}.ts`, [fn], `test('${fn} includes both ends', () => {\n\tassert.deepEqual(${fn}(2, 5), [2, 3, 4, 5]);\n\tassert.deepEqual(${fn}(7, 7), [7]);\n\tassert.deepEqual(${fn}(4, 3), []);\n});`) },
			keepTest: { file: `${fn}.keep.test.ts`, content: tsTest(`${fn}.ts`, [other], `test('${other} adds the values', () => {\n\tassert.equal(${other}([1, 2, 3]), 6);\n\tassert.equal(${other}([]), 0);\n});`) },
			subject: `Make ${fn} include its end value`,
			body: `${fn}(start, end) should return every whole number from start to end with both ends included, so ${fn}(2, 5) is [2, 3, 4, 5] and ${fn}(7, 7) is [7]. When end is less than start it returns an empty list.`,
		};
	},
};

const discountThreshold: IEasyFamily = {
	name: 'discount-threshold', band: 1, language: 'typescript', variants: 4,
	make(variant) {
		const [fn, threshold, percent] = pick([['priceAfterDiscount', 50, 10], ['checkoutTotal', 100, 15], ['orderPrice', 200, 20], ['basketTotal', 80, 5]] as const, variant);
		const before = `const THRESHOLD = ${threshold};
const DISCOUNT_PERCENT = ${percent};

/** The total to pay: orders over the threshold get the discount. */
export function ${fn}(total: number): number {
	if (total > THRESHOLD) {
		return Math.round(total * (100 - DISCOUNT_PERCENT)) / 100;
	}
	return total;
}

export function withTax(amount: number, ratePercent: number): number {
	return Math.round(amount * (100 + ratePercent)) / 100;
}
`;
		const after = before.replace('if (total > THRESHOLD)', 'if (total >= THRESHOLD)').replace('orders over the threshold', 'orders at or over the threshold');
		const discounted = Math.round(threshold * (100 - percent)) / 100;
		return {
			file: `${fn}.ts`, before, after,
			changeTest: { file: `${fn}.change.test.ts`, content: tsTest(`${fn}.ts`, [fn], `test('an order of exactly ${threshold} gets the discount', () => {\n\tassert.equal(${fn}(${threshold}), ${discounted});\n\tassert.equal(${fn}(${threshold - 1}), ${threshold - 1});\n\tassert.equal(${fn}(${threshold * 2}), ${Math.round(threshold * 2 * (100 - percent)) / 100});\n});`) },
			keepTest: { file: `${fn}.keep.test.ts`, content: tsTest(`${fn}.ts`, ['withTax'], `test('withTax adds the rate', () => {\n\tassert.equal(withTax(100, 8), 108);\n\tassert.equal(withTax(0, 8), 0);\n});`) },
			subject: `Give the discount to orders of exactly ${threshold}`,
			body: `${fn} gives the ${percent}% discount only to totals above ${threshold}. A total of exactly ${threshold} should get it too; totals below ${threshold} stay as they are.`,
		};
	},
};

const emptyAverage: IEasyFamily = {
	name: 'empty-average', band: 1, language: 'typescript', variants: 4,
	make(variant) {
		const [fn, other] = pick([['average', 'largest'], ['meanOf', 'highest'], ['arithmeticMean', 'peak'], ['averageScore', 'bestScore']], variant);
		const before = `export function ${fn}(values: readonly number[]): number {
	let total = 0;
	for (const value of values) {
		total += value;
	}
	return total / values.length;
}

export function ${other}(values: readonly number[]): number | undefined {
	let best: number | undefined;
	for (const value of values) {
		if (best === undefined || value > best) {
			best = value;
		}
	}
	return best;
}
`;
		return {
			file: `${fn}.ts`, before, after: before.replace('\tlet total = 0;\n\tfor (const value of values) {\n\t\ttotal += value;', '\tif (values.length === 0) {\n\t\treturn 0;\n\t}\n\tlet total = 0;\n\tfor (const value of values) {\n\t\ttotal += value;'),
			changeTest: { file: `${fn}.change.test.ts`, content: tsTest(`${fn}.ts`, [fn], `test('${fn} of nothing is 0', () => {\n\tassert.equal(${fn}([]), 0);\n\tassert.equal(${fn}([2, 4, 9]), 5);\n});`) },
			keepTest: { file: `${fn}.keep.test.ts`, content: tsTest(`${fn}.ts`, [other], `test('${other} finds the largest', () => {\n\tassert.equal(${other}([3, 9, 2]), 9);\n\tassert.equal(${other}([]), undefined);\n});`) },
			subject: `Return 0 from ${fn} for an empty list`,
			body: `${fn}([]) returns NaN. It should return 0 for an empty list; other lists keep their mean.`,
		};
	},
};

const titleWords: IEasyFamily = {
	name: 'title-words', band: 1, language: 'python', variants: 4,
	make(variant) {
		const [module, fn, other] = pick([['headings', 'title_words', 'count_words'], ['labels', 'capitalize_words', 'word_total'], ['captions', 'to_title', 'number_of_words'], ['names', 'proper_case', 'words_in']], variant);
		const before = `def ${fn}(text):
    """Each word starts with a capital letter and continues in lower case."""
    return " ".join(word[:1].upper() + word[1:] for word in text.split())


def ${other}(text):
    return len(text.split())
`;
		return {
			file: `${module}.py`, before, after: before.replace('word[:1].upper() + word[1:] for', 'word[:1].upper() + word[1:].lower() for'),
			changeTest: { file: 'test_change.py', content: pyTest(module, [fn], `    def test_rest_of_each_word_is_lower_case(self):\n        self.assertEqual(${fn}("hELLO wORLD"), "Hello World")\n        self.assertEqual(${fn}("  mixed   CASE  "), "Mixed Case")`) },
			keepTest: { file: 'test_keep.py', content: pyTest(module, [other], `    def test_counts_words(self):\n        self.assertEqual(${other}("one two  three"), 3)\n        self.assertEqual(${other}(""), 0)`) },
			subject: `Lower-case the rest of each word in ${fn}`,
			body: `${fn} capitalises the first letter of each word but leaves the other letters as they were, so "hELLO" stays "HELLO". The rest of each word should be lower case: "hELLO wORLD" becomes "Hello World".`,
		};
	},
};

const clampBounds: IEasyFamily = {
	name: 'clamp-bounds', band: 1, language: 'python', variants: 4,
	make(variant) {
		const [module, fn, other] = pick([['bounds', 'clamp', 'lerp'], ['limits', 'keep_within', 'blend'], ['ranges', 'bounded', 'mix'], ['span', 'restrict', 'interpolate']], variant);
		const before = `def ${fn}(value, low, high):
    """value, moved into the range from low to high."""
    return min(low, max(high, value))


def ${other}(start, end, fraction):
    return start + (end - start) * fraction
`;
		return {
			file: `${module}.py`, before, after: before.replace('return min(low, max(high, value))', 'return max(low, min(high, value))'),
			changeTest: { file: 'test_change.py', content: pyTest(module, [fn], `    def test_keeps_value_in_range(self):\n        self.assertEqual(${fn}(5, 0, 10), 5)\n        self.assertEqual(${fn}(-3, 0, 10), 0)\n        self.assertEqual(${fn}(42, 0, 10), 10)`) },
			keepTest: { file: 'test_keep.py', content: pyTest(module, [other], `    def test_interpolates(self):\n        self.assertEqual(${other}(0, 10, 0.5), 5)\n        self.assertEqual(${other}(2, 4, 0), 2)`) },
			subject: `Fix ${fn}, which returns the wrong bound`,
			body: `${fn}(value, low, high) should return value when it is between low and high, low when it is below, and high when it is above. It currently returns low for most inputs.`,
		};
	},
};

const lastItem: IEasyFamily = {
	name: 'last-item', band: 1, language: 'typescript', variants: 4,
	make(variant) {
		const [fn, other] = pick([['lastItem', 'firstItem'], ['finalEntry', 'initialEntry'], ['tail', 'head'], ['newest', 'oldest']], variant);
		const before = `export function ${other}<T>(list: readonly T[]): T | undefined {
	return list[0];
}

/** The last element, or undefined for an empty list. */
export function ${fn}<T>(list: readonly T[]): T | undefined {
	return list[list.length];
}
`;
		return {
			file: `${fn}.ts`, before, after: before.replace('return list[list.length];', 'return list[list.length - 1];'),
			changeTest: { file: `${fn}.change.test.ts`, content: tsTest(`${fn}.ts`, [fn], `test('${fn} returns the last element', () => {\n\tassert.equal(${fn}(['a', 'b', 'c']), 'c');\n\tassert.equal(${fn}([7]), 7);\n\tassert.equal(${fn}([]), undefined);\n});`) },
			keepTest: { file: `${fn}.keep.test.ts`, content: tsTest(`${fn}.ts`, [other], `test('${other} returns the first element', () => {\n\tassert.equal(${other}(['a', 'b']), 'a');\n\tassert.equal(${other}([]), undefined);\n});`) },
			subject: `Make ${fn} return the last element`,
			body: `${fn} always returns undefined. It should return the last element of the list, and undefined only when the list is empty.`,
		};
	},
};

const percentText: IEasyFamily = {
	name: 'percent-text', band: 1, language: 'python', variants: 4,
	make(variant) {
		const [module, fn, other, digits] = pick([['report', 'as_percent', 'as_count', 1], ['stats', 'percent_label', 'count_label', 2], ['summary', 'share_text', 'total_text', 0], ['display', 'ratio_text', 'amount_text', 1]] as const, variant);
		const before = `def ${fn}(ratio):
    """A ratio such as 0.25 as text such as "25.0%" (${digits} decimal places)."""
    return f"{round(ratio, ${digits}) * 100:.${digits}f}%"


def ${other}(count, noun):
    return f"{count} {noun}" if count == 1 else f"{count} {noun}s"
`;
		const sample = (value: number) => `${(Math.round(value * 100 * 10 ** digits) / 10 ** digits).toFixed(digits)}%`;
		return {
			file: `${module}.py`, before, after: before.replace(`return f"{round(ratio, ${digits}) * 100:.${digits}f}%"`, `return f"{ratio * 100:.${digits}f}%"`),
			changeTest: { file: 'test_change.py', content: pyTest(module, [fn], `    def test_percent_text(self):\n        self.assertEqual(${fn}(0.25), "${sample(0.25)}")\n        self.assertEqual(${fn}(0.123456), "${sample(0.123456)}")\n        self.assertEqual(${fn}(1), "${sample(1)}")`) },
			keepTest: { file: 'test_keep.py', content: pyTest(module, [other], `    def test_count_text(self):\n        self.assertEqual(${other}(1, "file"), "1 file")\n        self.assertEqual(${other}(3, "file"), "3 files")`) },
			subject: `Round ${fn} after converting to a percentage`,
			body: `${fn} rounds the ratio before multiplying by 100, so 0.123456 is shown with the wrong digits. Multiply by 100 first and then show ${digits} decimal place${digits === 1 ? '' : 's'}: 0.123456 becomes "${sample(0.123456)}".`,
		};
	},
};

// --- band 2: one function of 4 to 15 lines ----------------------------------------------------------

const chunkList: IEasyFamily = {
	name: 'chunk-list', band: 2, language: 'typescript', variants: 4,
	make(variant) {
		const [fn, other] = pick([['chunk', 'flatten'], ['inGroupsOf', 'joinGroups'], ['batches', 'unbatch'], ['splitEvery', 'concatAll']], variant);
		const before = `export function ${other}<T>(groups: readonly (readonly T[])[]): T[] {
	const out: T[] = [];
	for (const group of groups) {
		out.push(...group);
	}
	return out;
}

/** Splits a list into consecutive groups of \`size\`; the last group may be shorter. */
export function ${fn}<T>(list: readonly T[], size: number): T[][] {
	throw new Error('not implemented');
}
`;
		const after = before.replace(`	throw new Error('not implemented');\n`, `	if (!Number.isInteger(size) || size < 1) {
		throw new RangeError('size must be a whole number of at least 1');
	}
	const groups: T[][] = [];
	for (let index = 0; index < list.length; index += size) {
		groups.push(list.slice(index, index + size));
	}
	return groups;
`);
		return {
			file: `${fn}.ts`, before, after,
			changeTest: { file: `${fn}.change.test.ts`, content: tsTest(`${fn}.ts`, [fn], `test('${fn} splits into groups', () => {\n\tassert.deepEqual(${fn}([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);\n\tassert.deepEqual(${fn}([1, 2, 3], 3), [[1, 2, 3]]);\n\tassert.deepEqual(${fn}([], 4), []);\n});\n\ntest('${fn} refuses a size below 1', () => {\n\tassert.throws(() => ${fn}([1], 0), RangeError);\n});`) },
			keepTest: { file: `${fn}.keep.test.ts`, content: tsTest(`${fn}.ts`, [other], `test('${other} joins groups', () => {\n\tassert.deepEqual(${other}([[1], [2, 3]]), [1, 2, 3]);\n});`) },
			subject: `Implement ${fn}`,
			body: `${fn}(list, size) should split the list into consecutive groups of size elements, the last group holding what is left: ${fn}([1, 2, 3, 4, 5], 2) is [[1, 2], [3, 4], [5]], and an empty list gives []. A size that is not a whole number of at least 1 throws a RangeError.`,
		};
	},
};

const durationText: IEasyFamily = {
	name: 'duration-text', band: 2, language: 'typescript', variants: 4,
	make(variant) {
		const [fn, other] = pick([['parseDuration', 'formatSeconds'], ['durationSeconds', 'secondsText'], ['toSeconds', 'fromSeconds'], ['readDuration', 'writeDuration']], variant);
		const before = `/** Seconds as "1h2m3s", leaving out zero parts; "0s" for zero. */
export function ${other}(seconds: number): string {
	const hours = Math.floor(seconds / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	const rest = seconds % 60;
	const parts = [hours ? \`\${hours}h\` : '', minutes ? \`\${minutes}m\` : '', rest ? \`\${rest}s\` : ''].join('');
	return parts || '0s';
}

/** Reads a duration such as "1h30m" or "45s" as seconds. */
export function ${fn}(text: string): number {
	throw new Error('not implemented');
}
`;
		const after = before.replace(`	throw new Error('not implemented');\n`, `	const match = /^(?:(\\d+)h)?(?:(\\d+)m)?(?:(\\d+)s)?$/.exec(text.trim());
	if (!match || text.trim() === '') {
		throw new Error(\`not a duration: \${text}\`);
	}
	const [, hours, minutes, seconds] = match;
	return Number(hours ?? 0) * 3600 + Number(minutes ?? 0) * 60 + Number(seconds ?? 0);
`);
		return {
			file: `${fn}.ts`, before, after,
			changeTest: { file: `${fn}.change.test.ts`, content: tsTest(`${fn}.ts`, [fn], `test('${fn} reads hours, minutes and seconds', () => {\n\tassert.equal(${fn}('1h30m'), 5400);\n\tassert.equal(${fn}('45s'), 45);\n\tassert.equal(${fn}('2h0m5s'), 7205);\n\tassert.equal(${fn}('10m'), 600);\n});\n\ntest('${fn} refuses other text', () => {\n\tassert.throws(() => ${fn}(''));\n\tassert.throws(() => ${fn}('5 minutes'));\n\tassert.throws(() => ${fn}('3m2h'));\n});`) },
			keepTest: { file: `${fn}.keep.test.ts`, content: tsTest(`${fn}.ts`, [other], `test('${other} writes durations', () => {\n\tassert.equal(${other}(3723), '1h2m3s');\n\tassert.equal(${other}(0), '0s');\n});`) },
			subject: `Implement ${fn}`,
			body: `${fn}(text) should read a duration written as hours, minutes and seconds in that order, each part optional, such as "1h30m", "45s" or "2h0m5s", and return the total in seconds. Surrounding spaces are ignored. Any other text, including an empty string or parts out of order, throws an Error.`,
		};
	},
};

const runLength: IEasyFamily = {
	name: 'run-length', band: 2, language: 'python', variants: 4,
	make(variant) {
		const [module, encode, decode] = pick([['packing', 'encode_runs', 'decode_runs'], ['compress', 'squeeze', 'expand'], ['runs', 'to_runs', 'from_runs'], ['codec', 'pack', 'unpack']], variant);
		const before = `def ${decode}(text):
    """"a3b1" -> "aaab": each letter followed by how many times it repeats."""
    out = []
    count = ""
    letter = None
    for character in text:
        if character.isdigit():
            count += character
        else:
            if letter is not None:
                out.append(letter * int(count))
            letter, count = character, ""
    if letter is not None:
        out.append(letter * int(count))
    return "".join(out)


def ${encode}(text):
    """"aaab" -> "a3b1"."""
    raise NotImplementedError
`;
		const after = before.replace(`    raise NotImplementedError\n`, `    out = []
    index = 0
    while index < len(text):
        letter = text[index]
        run = 1
        while index + run < len(text) and text[index + run] == letter:
            run += 1
        out.append(f"{letter}{run}")
        index += run
    return "".join(out)
`);
		return {
			file: `${module}.py`, before, after,
			changeTest: { file: 'test_change.py', content: pyTest(module, [encode, decode], `    def test_encodes_runs(self):\n        self.assertEqual(${encode}("aaabcc"), "a3b1c2")\n        self.assertEqual(${encode}(""), "")\n        self.assertEqual(${encode}("x"), "x1")\n        self.assertEqual(${encode}("aaaaaaaaaaaa"), "a12")\n\n    def test_round_trip(self):\n        self.assertEqual(${decode}(${encode}("zzzyyx")), "zzzyyx")`) },
			keepTest: { file: 'test_keep.py', content: pyTest(module, [decode], `    def test_decodes_runs(self):\n        self.assertEqual(${decode}("a3b1"), "aaab")\n        self.assertEqual(${decode}("q10"), "q" * 10)`) },
			subject: `Implement ${encode}`,
			body: `${encode}(text) should be the inverse of ${decode}: each run of one repeated letter becomes the letter followed by the length of the run, so "aaabcc" becomes "a3b1c2" and "" stays "". Runs longer than nine are written with all their digits ("a12").`,
		};
	},
};

const topWords: IEasyFamily = {
	name: 'top-words', band: 2, language: 'typescript', variants: 4,
	make(variant) {
		const [fn, other] = pick([['topWords', 'wordsOf'], ['mostFrequent', 'splitWords'], ['commonWords', 'tokenize'], ['frequentTerms', 'termsOf']], variant);
		const before = `/** The words of a text, lower case, without punctuation. */
export function ${other}(text: string): string[] {
	return text.toLowerCase().match(/[a-z0-9']+/g) ?? [];
}

/** The \`count\` most frequent words, most frequent first; ties in alphabetical order. */
export function ${fn}(text: string, count: number): string[] {
	throw new Error('not implemented');
}
`;
		const after = before.replace(`	throw new Error('not implemented');\n`, `	const tally = new Map<string, number>();
	for (const word of ${other}(text)) {
		tally.set(word, (tally.get(word) ?? 0) + 1);
	}
	return [...tally.entries()]
		.sort((first, second) => second[1] - first[1] || (first[0] < second[0] ? -1 : first[0] > second[0] ? 1 : 0))
		.slice(0, count)
		.map(([word]) => word);
`);
		return {
			file: `${fn}.ts`, before, after,
			changeTest: { file: `${fn}.change.test.ts`, content: tsTest(`${fn}.ts`, [fn], `test('${fn} ranks words by frequency, ties alphabetically', () => {\n\tassert.deepEqual(${fn}('b a c b a b', 2), ['b', 'a']);\n\tassert.deepEqual(${fn}('Pear apple. pear! Fig fig', 3), ['fig', 'pear', 'apple']);\n\tassert.deepEqual(${fn}('', 3), []);\n\tassert.deepEqual(${fn}('one', 5), ['one']);\n});`) },
			keepTest: { file: `${fn}.keep.test.ts`, content: tsTest(`${fn}.ts`, [other], `test('${other} splits words', () => {\n\tassert.deepEqual(${other}('Hello, World!'), ['hello', 'world']);\n});`) },
			subject: `Implement ${fn}`,
			body: `${fn}(text, count) should return the count most frequent words of the text, as ${other} splits it, most frequent first. Words with the same frequency come in alphabetical order. If there are fewer distinct words than count, return them all.`,
		};
	},
};

const medianValue: IEasyFamily = {
	name: 'median-value', band: 2, language: 'python', variants: 4,
	make(variant) {
		const [module, fn, other] = pick([['center', 'median', 'mean'], ['middle', 'middle_value', 'average'], ['statistics_lite', 'median_of', 'mean_of'], ['measures', 'midpoint_value', 'mean_value']], variant);
		const before = `def ${other}(values):
    if not values:
        raise ValueError("no values")
    return sum(values) / len(values)


def ${fn}(values):
    """The middle value of the sorted values, or the mean of the two middle ones."""
    raise NotImplementedError
`;
		const after = before.replace(`    raise NotImplementedError\n`, `    if not values:
        raise ValueError("no values")
    ordered = sorted(values)
    middle = len(ordered) // 2
    if len(ordered) % 2 == 1:
        return ordered[middle]
    return (ordered[middle - 1] + ordered[middle]) / 2
`);
		return {
			file: `${module}.py`, before, after,
			changeTest: { file: 'test_change.py', content: pyTest(module, [fn], `    def test_median(self):\n        self.assertEqual(${fn}([3, 1, 2]), 2)\n        self.assertEqual(${fn}([4, 1, 3, 2]), 2.5)\n        self.assertEqual(${fn}([7]), 7)\n\n    def test_empty(self):\n        with self.assertRaises(ValueError):\n            ${fn}([])`) },
			keepTest: { file: 'test_keep.py', content: pyTest(module, [other], `    def test_mean(self):\n        self.assertEqual(${other}([1, 2, 3]), 2)`) },
			subject: `Implement ${fn}`,
			body: `${fn}(values) should return the middle value of the values once sorted; for an even number of values, the mean of the two middle ones. The input list must not be changed. An empty list raises ValueError, as ${other} does.`,
		};
	},
};

const romanNumerals: IEasyFamily = {
	name: 'roman-numerals', band: 2, language: 'typescript', variants: 4,
	make(variant) {
		const [fn, other] = pick([['toRoman', 'fromRoman'], ['romanOf', 'valueOfRoman'], ['writeRoman', 'readRoman'], ['asRomanNumeral', 'parseRomanNumeral']], variant);
		const before = `const VALUES: readonly [string, number][] = [['M', 1000], ['CM', 900], ['D', 500], ['CD', 400], ['C', 100], ['XC', 90], ['L', 50], ['XL', 40], ['X', 10], ['IX', 9], ['V', 5], ['IV', 4], ['I', 1]];

export function ${other}(text: string): number {
	let total = 0;
	let rest = text;
	for (const [symbol, value] of VALUES) {
		while (rest.startsWith(symbol)) {
			total += value;
			rest = rest.slice(symbol.length);
		}
	}
	return total;
}

/** A whole number from 1 to 3999 as a Roman numeral. */
export function ${fn}(value: number): string {
	throw new Error('not implemented');
}
`;
		const after = before.replace(`	throw new Error('not implemented');\n`, `	if (!Number.isInteger(value) || value < 1 || value > 3999) {
		throw new RangeError('only whole numbers from 1 to 3999');
	}
	let out = '';
	let rest = value;
	for (const [symbol, amount] of VALUES) {
		while (rest >= amount) {
			out += symbol;
			rest -= amount;
		}
	}
	return out;
`);
		return {
			file: `${fn}.ts`, before, after,
			changeTest: { file: `${fn}.change.test.ts`, content: tsTest(`${fn}.ts`, [fn], `test('${fn} writes numerals', () => {\n\tassert.equal(${fn}(4), 'IV');\n\tassert.equal(${fn}(1994), 'MCMXCIV');\n\tassert.equal(${fn}(3999), 'MMMCMXCIX');\n\tassert.equal(${fn}(58), 'LVIII');\n});\n\ntest('${fn} refuses numbers out of range', () => {\n\tassert.throws(() => ${fn}(0), RangeError);\n\tassert.throws(() => ${fn}(4000), RangeError);\n\tassert.throws(() => ${fn}(2.5), RangeError);\n});`) },
			keepTest: { file: `${fn}.keep.test.ts`, content: tsTest(`${fn}.ts`, [other], `test('${other} reads numerals', () => {\n\tassert.equal(${other}('XLII'), 42);\n});`) },
			subject: `Implement ${fn}`,
			body: `${fn}(value) should write a whole number from 1 to 3999 as a Roman numeral, using the same symbols and subtractive pairs as ${other} reads (1994 is "MCMXCIV"). Anything else, including 0, 4000 and fractions, throws a RangeError.`,
		};
	},
};

const slugText: IEasyFamily = {
	name: 'slug-text', band: 2, language: 'typescript', variants: 4,
	make(variant) {
		const [fn, other] = pick([['slugify', 'truncate'], ['toSlug', 'shorten'], ['urlName', 'clip'], ['pathSegment', 'cutTo']], variant);
		const before = `/** The text cut to \`length\` characters, with "…" in place of what was cut. */
export function ${other}(text: string, length: number): string {
	return text.length <= length ? text : \`\${text.slice(0, Math.max(0, length - 1))}…\`;
}

/** A title as a lower-case slug of letters, digits and single dashes. */
export function ${fn}(title: string): string {
	throw new Error('not implemented');
}
`;
		const after = before.replace(`	throw new Error('not implemented');\n`, `	return title
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
`);
		return {
			file: `${fn}.ts`, before, after,
			changeTest: { file: `${fn}.change.test.ts`, content: tsTest(`${fn}.ts`, [fn], `test('${fn} makes slugs', () => {\n\tassert.equal(${fn}('Hello, World!'), 'hello-world');\n\tassert.equal(${fn}('  Many   spaces -- here  '), 'many-spaces-here');\n\tassert.equal(${fn}('Version 2.0 notes'), 'version-2-0-notes');\n\tassert.equal(${fn}('***'), '');\n});`) },
			keepTest: { file: `${fn}.keep.test.ts`, content: tsTest(`${fn}.ts`, [other], `test('${other} cuts long text', () => {\n\tassert.equal(${other}('abcdef', 4), 'abc…');\n\tassert.equal(${other}('abc', 4), 'abc');\n});`) },
			subject: `Implement ${fn}`,
			body: `${fn}(title) should lower-case the title and replace every run of characters other than a to z and 0 to 9 with a single dash, with no dash at the start or the end: "Hello, World!" becomes "hello-world" and "Version 2.0 notes" becomes "version-2-0-notes". A title with no letters or digits gives "".`,
		};
	},
};

// --- band 3: 16 to 60 changed lines across several functions ----------------------------------------

const stockBook: IEasyFamily = {
	name: 'stock-book', band: 3, language: 'typescript', variants: 4,
	make(variant) {
		const [cls] = pick([['Inventory'], ['StockBook'], ['Pantry'], ['Warehouse']], variant);
		const before = `/** Quantities of items by name. */
export class ${cls} {
	private readonly counts = new Map<string, number>();

	add(item: string, quantity: number): void {
		this.counts.set(item, (this.counts.get(item) ?? 0) + quantity);
	}

	quantity(item: string): number {
		return this.counts.get(item) ?? 0;
	}

	total(): number {
		let sum = 0;
		for (const value of this.counts.values()) {
			sum += value;
		}
		return sum;
	}
}
`;
		const after = `/** Quantities of items by name. */
export class ${cls} {
	private readonly counts = new Map<string, number>();

	add(item: string, quantity: number): void {
		if (!Number.isInteger(quantity) || quantity <= 0) {
			throw new RangeError('quantity must be a whole number above 0');
		}
		this.counts.set(item, (this.counts.get(item) ?? 0) + quantity);
	}

	remove(item: string, quantity: number): void {
		if (!Number.isInteger(quantity) || quantity <= 0) {
			throw new RangeError('quantity must be a whole number above 0');
		}
		const held = this.counts.get(item) ?? 0;
		if (quantity > held) {
			throw new Error(\`only \${held} of \${item} in stock\`);
		}
		if (held === quantity) {
			this.counts.delete(item);
		} else {
			this.counts.set(item, held - quantity);
		}
	}

	quantity(item: string): number {
		return this.counts.get(item) ?? 0;
	}

	items(): string[] {
		return [...this.counts.keys()].sort();
	}

	total(): number {
		let sum = 0;
		for (const value of this.counts.values()) {
			sum += value;
		}
		return sum;
	}
}
`;
		const lower = cls.toLowerCase();
		return {
			file: `${lower}.ts`, before, after,
			changeTest: { file: `${lower}.change.test.ts`, content: tsTest(`${lower}.ts`, [cls], `test('remove takes stock away and refuses more than is held', () => {\n\tconst book = new ${cls}();\n\tbook.add('bolt', 5);\n\tbook.remove('bolt', 2);\n\tassert.equal(book.quantity('bolt'), 3);\n\tassert.throws(() => book.remove('bolt', 4));\n\tassert.equal(book.quantity('bolt'), 3);\n\tbook.remove('bolt', 3);\n\tassert.deepEqual(book.items(), []);\n});\n\ntest('items lists what is held, sorted', () => {\n\tconst book = new ${cls}();\n\tbook.add('nut', 1);\n\tbook.add('axle', 2);\n\tassert.deepEqual(book.items(), ['axle', 'nut']);\n});\n\ntest('quantities must be whole numbers above 0', () => {\n\tconst book = new ${cls}();\n\tassert.throws(() => book.add('nut', 0), RangeError);\n\tassert.throws(() => book.add('nut', 1.5), RangeError);\n\tbook.add('nut', 1);\n\tassert.throws(() => book.remove('nut', -1), RangeError);\n});`) },
			keepTest: { file: `${lower}.keep.test.ts`, content: tsTest(`${lower}.ts`, [cls], `test('add and total', () => {\n\tconst book = new ${cls}();\n\tbook.add('nut', 2);\n\tbook.add('nut', 3);\n\tbook.add('bolt', 1);\n\tassert.equal(book.quantity('nut'), 5);\n\tassert.equal(book.total(), 6);\n});`) },
			subject: `Add remove and items to ${cls}, and validate quantities`,
			body: `${cls} needs three changes. remove(item, quantity) takes quantity away and throws an Error, changing nothing, when more is asked for than is held; an item whose quantity reaches 0 is no longer held. items() returns the names of the items held, sorted. add and remove throw a RangeError unless quantity is a whole number above 0.`,
		};
	},
};

const intervalSet: IEasyFamily = {
	name: 'interval-set', band: 3, language: 'typescript', variants: 4,
	make(variant) {
		const [merge, covered, contains] = pick([['mergeIntervals', 'coveredLength', 'covers'], ['unionOf', 'totalSpan', 'inAny'], ['combineRanges', 'rangeLength', 'withinRanges'], ['joinSpans', 'spanSum', 'isCovered']], variant);
		const before = `export type Interval = readonly [number, number];

/** Each interval with its ends in order. */
export function normalize(intervals: readonly Interval[]): Interval[] {
	return intervals.map(([a, b]) => (a <= b ? [a, b] : [b, a]) as Interval);
}

/** Overlapping or touching intervals joined, sorted by start. */
export function ${merge}(intervals: readonly Interval[]): Interval[] {
	throw new Error('not implemented');
}

/** The length of the number line the intervals cover, counting overlaps once. */
export function ${covered}(intervals: readonly Interval[]): number {
	throw new Error('not implemented');
}

/** Whether the value is inside one of the intervals, ends included. */
export function ${contains}(intervals: readonly Interval[], value: number): boolean {
	throw new Error('not implemented');
}
`;
		const after = before.replace(`export function ${merge}(intervals: readonly Interval[]): Interval[] {
	throw new Error('not implemented');
}`, `export function ${merge}(intervals: readonly Interval[]): Interval[] {
	const sorted = normalize(intervals).sort((first, second) => first[0] - second[0]);
	const out: [number, number][] = [];
	for (const [start, end] of sorted) {
		const last = out[out.length - 1];
		if (last && start <= last[1]) {
			last[1] = Math.max(last[1], end);
		} else {
			out.push([start, end]);
		}
	}
	return out;
}`).replace(`export function ${covered}(intervals: readonly Interval[]): number {
	throw new Error('not implemented');
}`, `export function ${covered}(intervals: readonly Interval[]): number {
	let total = 0;
	for (const [start, end] of ${merge}(intervals)) {
		total += end - start;
	}
	return total;
}`).replace(`export function ${contains}(intervals: readonly Interval[], value: number): boolean {
	throw new Error('not implemented');
}`, `export function ${contains}(intervals: readonly Interval[], value: number): boolean {
	return normalize(intervals).some(([start, end]) => start <= value && value <= end);
}`);
		return {
			file: `${merge}.ts`, before, after,
			changeTest: { file: `${merge}.change.test.ts`, content: tsTest(`${merge}.ts`, [merge, covered, contains], `test('${merge} joins overlapping and touching intervals', () => {\n\tassert.deepEqual(${merge}([[5, 8], [1, 3], [2, 4], [8, 9]]), [[1, 4], [5, 9]]);\n\tassert.deepEqual(${merge}([[4, 1]]), [[1, 4]]);\n\tassert.deepEqual(${merge}([]), []);\n});\n\ntest('${covered} counts overlaps once', () => {\n\tassert.equal(${covered}([[1, 3], [2, 6], [10, 11]]), 6);\n\tassert.equal(${covered}([]), 0);\n});\n\ntest('${contains} includes the ends', () => {\n\tassert.equal(${contains}([[1, 3], [7, 9]], 3), true);\n\tassert.equal(${contains}([[1, 3], [7, 9]], 5), false);\n\tassert.equal(${contains}([[9, 7]], 8), true);\n});`) },
			keepTest: { file: `${merge}.keep.test.ts`, content: tsTest(`${merge}.ts`, ['normalize'], `test('normalize orders each interval', () => {\n\tassert.deepEqual(normalize([[3, 1], [2, 5]]), [[1, 3], [2, 5]]);\n});`) },
			subject: `Implement ${merge}, ${covered} and ${contains}`,
			body: `Implement the three unfinished functions. ${merge} joins intervals that overlap or touch (an end equal to the next start) and returns them sorted by start, each with its ends in order as normalize gives them. ${covered} is the total length the intervals cover, counting overlaps once. ${contains} says whether a value lies inside any interval, ends included. Use normalize for intervals given with their ends reversed.`,
		};
	},
};

const ledgerBook: IEasyFamily = {
	name: 'ledger-book', band: 3, language: 'python', variants: 4,
	make(variant) {
		const [module, cls] = pick([['ledger', 'Ledger'], ['wallet', 'Wallet'], ['account', 'Account'], ['purse', 'Purse']], variant);
		const before = `class ${cls}:
    """Money in whole cents."""

    def __init__(self, opening=0):
        self._balance = opening
        self._history = []

    def deposit(self, cents):
        self._balance += cents

    def balance(self):
        return self._balance
`;
		const after = `class InsufficientFunds(Exception):
    pass


class ${cls}:
    """Money in whole cents."""

    def __init__(self, opening=0):
        self._balance = opening
        self._history = []

    def deposit(self, cents):
        self._check_amount(cents)
        self._balance += cents
        self._history.append(("deposit", cents))

    def withdraw(self, cents):
        self._check_amount(cents)
        if cents > self._balance:
            raise InsufficientFunds(f"balance is {self._balance}")
        self._balance -= cents
        self._history.append(("withdraw", cents))

    def transfer_to(self, other, cents):
        self.withdraw(cents)
        other.deposit(cents)

    def balance(self):
        return self._balance

    def history(self):
        return list(self._history)

    @staticmethod
    def _check_amount(cents):
        if not isinstance(cents, int) or isinstance(cents, bool) or cents <= 0:
            raise ValueError("amount must be a whole number of cents above 0")
`;
		return {
			file: `${module}.py`, before, after,
			changeTest: { file: 'test_change.py', content: pyTest(module, [cls, 'InsufficientFunds'], `    def test_withdraw_and_overdraft(self):\n        book = ${cls}(100)\n        book.withdraw(30)\n        self.assertEqual(book.balance(), 70)\n        with self.assertRaises(InsufficientFunds):\n            book.withdraw(71)\n        self.assertEqual(book.balance(), 70)\n\n    def test_transfer(self):\n        first, second = ${cls}(50), ${cls}()\n        first.transfer_to(second, 20)\n        self.assertEqual((first.balance(), second.balance()), (30, 20))\n        with self.assertRaises(InsufficientFunds):\n            first.transfer_to(second, 31)\n        self.assertEqual((first.balance(), second.balance()), (30, 20))\n\n    def test_history_and_amounts(self):\n        book = ${cls}()\n        book.deposit(5)\n        book.withdraw(2)\n        self.assertEqual(book.history(), [("deposit", 5), ("withdraw", 2)])\n        for bad in (0, -1, 1.5):\n            with self.assertRaises(ValueError):\n                book.deposit(bad)`) },
			keepTest: { file: 'test_keep.py', content: pyTest(module, [cls], `    def test_deposit(self):\n        book = ${cls}(10)\n        book.deposit(15)\n        self.assertEqual(book.balance(), 25)`) },
			subject: `Add withdrawals, transfers and history to ${cls}`,
			body: `${cls} should gain withdraw(cents), transfer_to(other, cents) and history(). withdraw raises a new exception class InsufficientFunds, defined in the same module, when the amount is more than the balance, and changes nothing. transfer_to withdraws from this ${cls.toLowerCase()} and deposits into the other, or does neither. history() returns a list of ("deposit", cents) and ("withdraw", cents) tuples in order. deposit and withdraw raise ValueError unless the amount is an int above 0.`,
		};
	},
};

const recentCache: IEasyFamily = {
	name: 'recent-cache', band: 3, language: 'typescript', variants: 4,
	make(variant) {
		const [cls] = pick([['RecentCache'], ['LeastRecentCache'], ['BoundedCache'], ['MemoCache']], variant);
		const before = `/** At most \`capacity\` entries; when full, adding a new key drops the least recently used one. */
export class ${cls}<K, V> {
	private readonly entries = new Map<K, V>();

	constructor(capacity: number) {
		if (!Number.isInteger(capacity) || capacity < 1) {
			throw new RangeError('capacity must be at least 1');
		}
		this.capacity = capacity;
	}

	readonly capacity: number;

	get size(): number {
		return this.entries.size;
	}

	get(key: K): V | undefined {
		throw new Error('not implemented');
	}

	set(key: K, value: V): void {
		throw new Error('not implemented');
	}

	keys(): K[] {
		throw new Error('not implemented');
	}
}
`;
		const after = before.replace(`	get(key: K): V | undefined {
		throw new Error('not implemented');
	}

	set(key: K, value: V): void {
		throw new Error('not implemented');
	}

	keys(): K[] {
		throw new Error('not implemented');
	}`, `	get(key: K): V | undefined {
		if (!this.entries.has(key)) {
			return undefined;
		}
		const value = this.entries.get(key) as V;
		this.entries.delete(key);
		this.entries.set(key, value);
		return value;
	}

	set(key: K, value: V): void {
		if (this.entries.has(key)) {
			this.entries.delete(key);
		} else if (this.entries.size >= this.capacity) {
			const oldest = this.entries.keys().next().value as K;
			this.entries.delete(oldest);
		}
		this.entries.set(key, value);
	}

	/** Keys from least to most recently used. */
	keys(): K[] {
		return [...this.entries.keys()];
	}`);
		const lower = cls.charAt(0).toLowerCase() + cls.slice(1);
		return {
			file: `${lower}.ts`, before, after,
			changeTest: { file: `${lower}.change.test.ts`, content: tsTest(`${lower}.ts`, [cls], `test('the least recently used key goes first', () => {\n\tconst cache = new ${cls}<string, number>(2);\n\tcache.set('a', 1);\n\tcache.set('b', 2);\n\tassert.equal(cache.get('a'), 1);\n\tcache.set('c', 3);\n\tassert.equal(cache.get('b'), undefined);\n\tassert.deepEqual(cache.keys(), ['a', 'c']);\n\tassert.equal(cache.size, 2);\n});\n\ntest('setting a key again updates it and makes it recent', () => {\n\tconst cache = new ${cls}<string, number>(2);\n\tcache.set('a', 1);\n\tcache.set('b', 2);\n\tcache.set('a', 10);\n\tcache.set('c', 3);\n\tassert.deepEqual(cache.keys(), ['a', 'c']);\n\tassert.equal(cache.get('a'), 10);\n\tassert.equal(cache.get('missing'), undefined);\n});`) },
			keepTest: { file: `${lower}.keep.test.ts`, content: tsTest(`${lower}.ts`, [cls], `test('capacity is checked', () => {\n\tassert.throws(() => new ${cls}(0), RangeError);\n\tassert.equal(new ${cls}(3).size, 0);\n});`) },
			subject: `Implement get, set and keys of ${cls}`,
			body: `${cls} has a capacity and should keep at most that many entries. get(key) returns the value or undefined, and a key that is read becomes the most recently used. set(key, value) adds or updates an entry and makes it the most recently used; adding a new key to a full cache first drops the least recently used entry. keys() lists the keys from least to most recently used.`,
		};
	},
};

const csvLine: IEasyFamily = {
	name: 'csv-line', band: 3, language: 'typescript', variants: 4,
	make(variant) {
		const [parse, format] = pick([['parseCsvLine', 'formatCsvLine'], ['readRow', 'writeRow'], ['splitRecord', 'joinRecord'], ['decodeLine', 'encodeLine']], variant);
		const before = `/** The fields of one line of comma-separated values. */
export function ${parse}(line: string): string[] {
	return line.split(',');
}

/** One line of comma-separated values from fields. */
export function ${format}(fields: readonly string[]): string {
	return fields.join(',');
}
`;
		const after = `/**
 * The fields of one line of comma-separated values. A field may be quoted with double quotes, and then
 * may contain commas, and a doubled quote stands for one quote.
 */
export function ${parse}(line: string): string[] {
	const fields: string[] = [];
	let field = '';
	let quoted = false;
	for (let index = 0; index < line.length; index++) {
		const character = line[index];
		if (quoted) {
			if (character === '"' && line[index + 1] === '"') {
				field += '"';
				index++;
			} else if (character === '"') {
				quoted = false;
			} else {
				field += character;
			}
		} else if (character === '"') {
			quoted = true;
		} else if (character === ',') {
			fields.push(field);
			field = '';
		} else {
			field += character;
		}
	}
	fields.push(field);
	return fields;
}

/** One line of comma-separated values from fields, quoting a field that holds a comma or a quote. */
export function ${format}(fields: readonly string[]): string {
	return fields.map(field => /[",]/.test(field) ? \`"\${field.replace(/"/g, '""')}"\` : field).join(',');
}
`;
		return {
			file: `${parse}.ts`, before, after,
			changeTest: { file: `${parse}.change.test.ts`, content: tsTest(`${parse}.ts`, [parse, format], `test('${parse} reads quoted fields', () => {\n\tassert.deepEqual(${parse}('a,"b,c",d'), ['a', 'b,c', 'd']);\n\tassert.deepEqual(${parse}('"say ""hi""",x'), ['say "hi"', 'x']);\n\tassert.deepEqual(${parse}('""'), ['']);\n});\n\ntest('${format} quotes when it has to, and round-trips', () => {\n\tassert.equal(${format}(['a', 'b,c', 'q"t']), 'a,"b,c","q""t"');\n\tconst fields = ['x', 'y, z', '"', ''];\n\tassert.deepEqual(${parse}(${format}(fields)), fields);\n});`) },
			keepTest: { file: `${parse}.keep.test.ts`, content: tsTest(`${parse}.ts`, [parse, format], `test('plain fields', () => {\n\tassert.deepEqual(${parse}('a,b,,c'), ['a', 'b', '', 'c']);\n\tassert.equal(${format}(['a', 'b']), 'a,b');\n});`) },
			subject: `Handle quoted fields in ${parse} and ${format}`,
			body: `${parse} splits on every comma, so quoted fields break. A field may be wrapped in double quotes; inside quotes a comma is part of the field and two double quotes stand for one. ${format} should write fields so that ${parse} reads them back: quote a field that contains a comma or a double quote, doubling its quotes, and leave other fields as they are.`,
		};
	},
};

const smallMatrix: IEasyFamily = {
	name: 'small-matrix', band: 3, language: 'python', variants: 4,
	make(variant) {
		const [module] = pick([['matrix'], ['grids'], ['tables2d'], ['linear']], variant);
		const before = `def shape(matrix):
    """(rows, columns) of a list of equal-length rows."""
    return (len(matrix), len(matrix[0]) if matrix else 0)


def transpose(matrix):
    raise NotImplementedError


def multiply(left, right):
    raise NotImplementedError


def identity(size):
    raise NotImplementedError


def scale(matrix, factor):
    raise NotImplementedError


def trace(matrix):
    raise NotImplementedError
`;
		const after = `def shape(matrix):
    """(rows, columns) of a list of equal-length rows."""
    return (len(matrix), len(matrix[0]) if matrix else 0)


def transpose(matrix):
    rows, columns = shape(matrix)
    return [[matrix[row][column] for row in range(rows)] for column in range(columns)]


def multiply(left, right):
    left_rows, left_columns = shape(left)
    right_rows, right_columns = shape(right)
    if left_columns != right_rows:
        raise ValueError(f"cannot multiply {left_rows}x{left_columns} by {right_rows}x{right_columns}")
    return [
        [sum(left[row][k] * right[k][column] for k in range(left_columns)) for column in range(right_columns)]
        for row in range(left_rows)
    ]


def identity(size):
    if size < 1:
        raise ValueError("size must be at least 1")
    return [[1 if row == column else 0 for column in range(size)] for row in range(size)]


def scale(matrix, factor):
    return [[value * factor for value in row] for row in matrix]


def trace(matrix):
    rows, columns = shape(matrix)
    if rows != columns:
        raise ValueError("trace needs a square matrix")
    return sum(matrix[index][index] for index in range(rows))
`;
		return {
			file: `${module}.py`, before, after,
			changeTest: { file: 'test_change.py', content: pyTest(module, ['transpose', 'multiply', 'identity', 'scale', 'trace'], `    def test_scale_and_trace(self):\n        self.assertEqual(scale([[1, 2], [3, 4]], 3), [[3, 6], [9, 12]])\n        self.assertEqual(trace([[1, 2], [3, 4]]), 5)\n        with self.assertRaises(ValueError):\n            trace([[1, 2, 3]])\n\n    def test_transpose(self):\n        self.assertEqual(transpose([[1, 2, 3], [4, 5, 6]]), [[1, 4], [2, 5], [3, 6]])\n\n    def test_multiply(self):\n        self.assertEqual(multiply([[1, 2], [3, 4]], [[5, 6], [7, 8]]), [[19, 22], [43, 50]])\n        self.assertEqual(multiply([[2, 0, 1]], [[1], [2], [3]]), [[5]])\n        with self.assertRaises(ValueError):\n            multiply([[1, 2]], [[1, 2]])\n\n    def test_identity(self):\n        self.assertEqual(identity(2), [[1, 0], [0, 1]])\n        self.assertEqual(multiply(identity(3), [[1], [2], [3]]), [[1], [2], [3]])\n        with self.assertRaises(ValueError):\n            identity(0)`) },
			keepTest: { file: 'test_keep.py', content: pyTest(module, ['shape'], `    def test_shape(self):\n        self.assertEqual(shape([[1, 2, 3], [4, 5, 6]]), (2, 3))\n        self.assertEqual(shape([]), (0, 0))`) },
			subject: 'Implement transpose, multiply, identity, scale and trace',
			body: 'Matrices are lists of equal-length rows. transpose(matrix) swaps rows and columns. multiply(left, right) is the matrix product and raises ValueError when the number of columns of left is not the number of rows of right. identity(size) is the size-by-size identity matrix; a size below 1 raises ValueError. scale(matrix, factor) multiplies every entry by factor. trace(matrix) is the sum of the diagonal of a square matrix and raises ValueError for one that is not square.',
		};
	},
};

const arithmetic: IEasyFamily = {
	name: 'arithmetic', band: 3, language: 'typescript', variants: 4,
	make(variant) {
		const [fn] = pick([['evaluate'], ['calculate'], ['compute'], ['solveExpression']], variant);
		const before = `export type Token = { readonly kind: 'number'; readonly value: number } | { readonly kind: 'symbol'; readonly value: string };

/** Numbers, + - * / and parentheses; spaces are ignored. */
export function tokenize(text: string): Token[] {
	const tokens: Token[] = [];
	const pattern = /\\s*(?:(\\d+(?:\\.\\d+)?)|([-+*\\/()]))/y;
	let match: RegExpExecArray | null;
	let position = 0;
	while (position < text.length && (match = pattern.exec(text)) !== null) {
		tokens.push(match[1] !== undefined ? { kind: 'number', value: Number(match[1]) } : { kind: 'symbol', value: match[2] });
		position = pattern.lastIndex;
	}
	if (text.slice(position).trim() !== '') {
		throw new SyntaxError(\`unexpected text at \${position}\`);
	}
	return tokens;
}

/** The value of an expression of numbers, + - * / and parentheses, with the usual precedence. */
export function ${fn}(text: string): number {
	throw new Error('not implemented');
}
`;
		const after = before.replace(`export function ${fn}(text: string): number {
	throw new Error('not implemented');
}`, `export function ${fn}(text: string): number {
	const tokens = tokenize(text);
	let index = 0;
	const peek = () => tokens[index];
	const take = () => tokens[index++];
	const primary = (): number => {
		const token = take();
		if (token?.kind === 'number') {
			return token.value;
		}
		if (token?.value === '-') {
			return -primary();
		}
		if (token?.value === '(') {
			const value = sum();
			if (take()?.value !== ')') {
				throw new SyntaxError('missing )');
			}
			return value;
		}
		throw new SyntaxError('expected a number');
	};
	const product = (): number => {
		let value = primary();
		while (peek()?.value === '*' || peek()?.value === '/') {
			value = take().value === '*' ? value * primary() : value / primary();
		}
		return value;
	};
	const sum = (): number => {
		let value = product();
		while (peek()?.value === '+' || peek()?.value === '-') {
			value = take().value === '+' ? value + product() : value - product();
		}
		return value;
	};
	const value = sum();
	if (index !== tokens.length) {
		throw new SyntaxError('unexpected token');
	}
	return value;
}`);
		return {
			file: `${fn}.ts`, before, after,
			changeTest: { file: `${fn}.change.test.ts`, content: tsTest(`${fn}.ts`, [fn], `test('${fn} follows precedence and parentheses', () => {\n\tassert.equal(${fn}('1 + 2 * 3'), 7);\n\tassert.equal(${fn}('(1 + 2) * 3'), 9);\n\tassert.equal(${fn}('10 / 4 - 1'), 1.5);\n\tassert.equal(${fn}('-(2 + 3) * 2'), -10);\n\tassert.equal(${fn}('8 - 3 - 2'), 3);\n});\n\ntest('${fn} refuses malformed expressions', () => {\n\tassert.throws(() => ${fn}('(1 + 2'), SyntaxError);\n\tassert.throws(() => ${fn}('1 +'), SyntaxError);\n\tassert.throws(() => ${fn}('2 3'), SyntaxError);\n});`) },
			keepTest: { file: `${fn}.keep.test.ts`, content: tsTest(`${fn}.ts`, ['tokenize'], `test('tokenize reads numbers and symbols', () => {\n\tassert.deepEqual(tokenize('1.5*(2)').map(token => token.value), [1.5, '*', '(', 2, ')']);\n\tassert.throws(() => tokenize('1 & 2'), SyntaxError);\n});`) },
			subject: `Implement ${fn}`,
			body: `${fn}(text) should return the value of an expression of numbers, + - * / and parentheses, using tokenize: * and / before + and -, operators of equal precedence from left to right, and a leading minus negating what follows (as in "-(2 + 3)"). A missing parenthesis, a missing operand or two numbers in a row throws a SyntaxError.`,
		};
	},
};

export const EASY_FAMILIES: readonly IEasyFamily[] = [
	inclusiveRange, discountThreshold, emptyAverage, titleWords, clampBounds, lastItem, percentText,
	chunkList, durationText, runLength, topWords, medianValue, romanNumerals, slugText,
	stockBook, intervalSet, ledgerBook, recentCache, csvLine, smallMatrix, arithmetic,
];
