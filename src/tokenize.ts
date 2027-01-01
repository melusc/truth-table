/*!
 * This file is part of @lusc/truth-table, a logic parser and table generator.
 * Copyright (C) 2026, Luca Schnellmann <oss@lusc.ch>

 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.

 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.

 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import {IndexedError} from './indexed-error.js';
import {operatorAliases, singleCharacterNotAliases} from './operator-alias.js';
import {Operator} from './operators.js';

export type Token = Readonly<
	| {
			type: TokenType.parens;
			parensType: 'open' | 'close';
			from: number;
			to: number;
			source: string;
	  }
	| {
			type: TokenType.operator;
			operator: Operator;
			from: number;
			to: number;
			source: string;
	  }
	| {
			characters: string;
			type: TokenType.variable;
			from: number;
			to: number;
			source: string;
	  }
>;

const VARIABLES_RE = /^\w+$/;
const PARENS_RE = /^[()]+$/;

export const enum TokenType {
	variable = 'variable',
	operator = 'operator',
	parens = 'parens',
}

function tokenizeOperator(
	characters: string,
	from: number,
	to: number,
	source: string,
): Token[] {
	const result: Token[] = [];

	while (
		characters.length > 0 &&
		singleCharacterNotAliases.has(characters.at(-1)!)
	) {
		result.unshift({
			type: TokenType.operator,
			operator: Operator.not,
			from: to - 1,
			to,
			source,
		});

		--to;
		characters = characters.slice(0, -1);
	}

	if (characters.length > 0) {
		const operator = operatorAliases.get(characters.toLowerCase());
		if (!operator) {
			throw new IndexedError(`Unknown operator "${characters}".`, from, to);
		}

		result.unshift({
			type: TokenType.operator,
			operator,
			from,
			to,
			source,
		});
	}

	return result;
}

export const tokenize = (input: string): Token[] => {
	input = input.normalize('NFKC');

	const result: Token[] = [];
	for (const match of input.matchAll(/\w+|[()]|[^\w()\s]+/g)) {
		const characters = match[0];
		const from = match.index;
		if (typeof from !== 'number') {
			throw new TypeError('Expected a number on match.index.');
		}

		const to = from + characters.length;

		if (VARIABLES_RE.test(characters)) {
			// Handle things like "and"
			if (operatorAliases.has(characters.toLowerCase())) {
				result.push({
					type: TokenType.operator,
					operator: operatorAliases.get(characters.toLowerCase())!,
					from,
					to,
					source: input,
				});
			} else if (/^\d/.test(characters)) {
				throw new IndexedError(
					'Variables may not start with a digit.',
					from,
					to,
				);
			} else {
				result.push({
					type: TokenType.variable,
					characters: characters.toUpperCase(),
					from,
					to,
					source: input,
				});
			}
		} else if (PARENS_RE.test(characters)) {
			result.push({
				type: TokenType.parens,
				parensType: characters === '(' ? 'open' : 'close',
				from,
				to,
				source: input,
			});
		} else {
			result.push(...tokenizeOperator(characters, from, to, input));
		}
	}

	return result;
};
