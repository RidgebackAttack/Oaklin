// Oaklin: renders note templates written for the Joplin "Templates" plugin (Handlebars syntax), so that
// the same templates work on mobile. Supports the documented variables and helpers, not all of Handlebars.

import moment = require('moment');

export type TemplateVariableType = 'text' | 'number' | 'boolean' | 'date' | 'time' | 'dropdown';

export interface TemplateVariable {
	name: string;
	label: string;
	type: TemplateVariableType;
	options: string[];
}

export interface ParsedTemplate {
	variables: TemplateVariable[];
	title: string|null;
	tags: string|null;
	notebook: string|null;
	todoAlarm: string|null;
	content: string;
}

export interface RenderOptions {
	dateFormat: string;
	timeFormat: string;
	noteId: string;
	now?: Date;
}

type Value = string|number|boolean|null|undefined;

const specialKeys = ['template_title', 'template_tags', 'template_notebook', 'template_todo_alarm'];

const unquote = (value: string) => {
	const trimmed = value.trim();
	if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith('\'') && trimmed.endsWith('\''))) return trimmed.slice(1, -1);
	return trimmed;
};

const parseType = (raw: string): { type: TemplateVariableType; options: string[] } => {
	const value = unquote(raw).trim();
	const dropdown = value.match(/^dropdown\s*\((.*)\)$/i);
	if (dropdown) return { type: 'dropdown', options: dropdown[1].split(',').map(o => o.trim()).filter(o => o) };
	const lower = value.toLowerCase();
	if (['text', 'number', 'boolean', 'date', 'time'].includes(lower)) return { type: lower as TemplateVariableType, options: [] };
	return { type: 'text', options: [] };
};

export const parseTemplate = (body: string): ParsedTemplate => {
	const result: ParsedTemplate = { variables: [], title: null, tags: null, notebook: null, todoAlarm: null, content: body };
	const match = body.match(/^\s*---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
	if (!match) return result;

	result.content = body.slice(match[0].length);
	const lines = match[1].split(/\r?\n/);
	let current: TemplateVariable|null = null;

	for (const line of lines) {
		if (!line.trim()) continue;
		const nested = line.match(/^\s{2,}(label|type)\s*:\s*(.*)$/);
		if (nested && current) {
			if (nested[1] === 'label') current.label = unquote(nested[2]);
			else Object.assign(current, parseType(nested[2]));
			continue;
		}
		const entry = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
		if (!entry) continue;
		const [, key, rawValue] = entry;
		current = null;
		if (specialKeys.includes(key)) {
			const value = unquote(rawValue);
			if (key === 'template_title') result.title = value;
			if (key === 'template_tags') result.tags = value;
			if (key === 'template_notebook') result.notebook = value;
			if (key === 'template_todo_alarm') result.todoAlarm = value;
			continue;
		}
		current = { name: key, label: key, ...parseType(rawValue || 'text') };
		result.variables.push(current);
	}
	return result;
};

export const templateDefaultValue = (type: TemplateVariableType, dateFormat: string, timeFormat: string): string|number|boolean => {
	if (type === 'boolean') return false;
	if (type === 'number') return 0;
	if (type === 'date') return moment().format(dateFormat);
	if (type === 'time') return moment().format(timeFormat);
	return '';
};

// "YYYY-MM-DD HH:mm" as used by template_todo_alarm, or null
export const parseTodoAlarm = (text: string) => {
	const value = moment(text.trim(), 'YYYY-MM-DD HH:mm', true);
	return value.isValid() ? value.valueOf() : null;
};

// ---- Parsing of the template body into a small tree ----

interface TextNode { kind: 'text'; text: string }
interface ExprNode { kind: 'expr'; expr: string }
interface BlockNode { kind: 'block'; name: string; args: string; children: Node[]; inverse: Node[] }
type Node = TextNode | ExprNode | BlockNode;

const tagRegex = /\{\{\{?\s*([#/^]?)\s*([\s\S]*?)\s*\}?\}\}/g;

const parseNodes = (source: string): Node[] => {
	const root: Node[] = [];
	const stack: { block: BlockNode; inElse: boolean }[] = [];
	const push = (node: Node) => {
		const top = stack[stack.length - 1];
		if (!top) root.push(node);
		else if (top.inElse) top.block.inverse.push(node);
		else top.block.children.push(node);
	};

	let last = 0;
	let match: RegExpExecArray|null;
	tagRegex.lastIndex = 0;
	while ((match = tagRegex.exec(source))) {
		if (match.index > last) push({ kind: 'text', text: source.slice(last, match.index) });
		last = tagRegex.lastIndex;
		const [, sigil, body] = match;
		if (body.startsWith('!')) continue;
		if (sigil === '#') {
			const [name, ...rest] = body.split(/\s+/);
			const block: BlockNode = { kind: 'block', name, args: rest.join(' '), children: [], inverse: [] };
			push(block);
			stack.push({ block, inElse: false });
		} else if (sigil === '/') {
			// Close the innermost matching block; unmatched closing tags are ignored
			for (let i = stack.length - 1; i >= 0; i--) {
				if (stack[i].block.name === body.trim()) {
					stack.length = i;
					break;
				}
			}
		} else if (body === 'else' && stack.length) {
			stack[stack.length - 1].inElse = true;
		} else {
			push({ kind: 'expr', expr: body });
		}
	}
	if (last < source.length) push({ kind: 'text', text: source.slice(last) });
	return root;
};

// ---- Expressions ----

const tokenize = (expr: string) => {
	const tokens: string[] = [];
	let i = 0;
	while (i < expr.length) {
		const c = expr[i];
		if (/\s/.test(c)) { i++; continue; }
		if (c === '"' || c === '\'') {
			const end = expr.indexOf(c, i + 1);
			const stop = end < 0 ? expr.length : end + 1;
			tokens.push(expr.slice(i, stop));
			i = stop;
			continue;
		}
		if (c === '(') {
			let depth = 0;
			let j = i;
			for (; j < expr.length; j++) {
				if (expr[j] === '(') depth++;
				if (expr[j] === ')') depth--;
				if (depth === 0) break;
			}
			tokens.push(expr.slice(i, j + 1));
			i = j + 1;
			continue;
		}
		let j = i;
		while (j < expr.length && !/\s/.test(expr[j])) {
			if (expr[j] === '=' && (expr[j + 1] === '"' || expr[j + 1] === '\'')) {
				const quote = expr[j + 1];
				const end = expr.indexOf(quote, j + 2);
				j = end < 0 ? expr.length : end + 1;
				break;
			}
			j++;
		}
		tokens.push(expr.slice(i, j));
		i = j;
	}
	return tokens;
};

const comparisonOperators: Record<string, (a: Value, b: Value)=> boolean> = {
	'==': (a, b) => a == b, // eslint-disable-line eqeqeq
	'===': (a, b) => a === b,
	'!=': (a, b) => a != b, // eslint-disable-line eqeqeq
	'!==': (a, b) => a !== b,
	'<': (a, b) => a < b,
	'<=': (a, b) => a <= b,
	'>': (a, b) => a > b,
	'>=': (a, b) => a >= b,
	eq: (a, b) => a == b, // eslint-disable-line eqeqeq
	seq: (a, b) => a === b,
	ne: (a, b) => a != b, // eslint-disable-line eqeqeq
	sne: (a, b) => a !== b,
	lt: (a, b) => a < b,
	lte: (a, b) => a <= b,
	gt: (a, b) => a > b,
	gte: (a, b) => a >= b,
};

export class TemplateRenderer {
	private values_: Record<string, Value>;
	private options_: RenderOptions;

	public constructor(variables: Record<string, Value>, options: RenderOptions) {
		this.options_ = options;
		const now = moment(options.now ?? new Date());
		const dateTime = `${options.dateFormat} ${options.timeFormat}`;
		this.values_ = {
			date: now.format(options.dateFormat),
			time: now.format(options.timeFormat),
			datetime: now.format(dateTime),
			bowm: now.clone().isoWeekday(1).format(options.dateFormat),
			bows: now.clone().day(0).format(options.dateFormat),
			note_id: options.noteId,
			...variables,
		};
	}

	private now_() {
		return moment(this.options_.now ?? new Date());
	}

	private literal_(token: string, scope: Record<string, Value>): Value {
		if (token.startsWith('(') && token.endsWith(')')) return this.evaluate_(token.slice(1, -1), scope);
		if (token.startsWith('"') || token.startsWith('\'')) return token.slice(1, -1);
		if (/^-?\d+(\.\d+)?$/.test(token)) return Number(token);
		if (token === 'true') return true;
		if (token === 'false') return false;
		if (token === 'null' || token === 'undefined') return null;
		if (token in scope) return scope[token];
		return this.values_[token] ?? '';
	}

	private datetime_(tokens: string[], scope: Record<string, Value>) {
		const params: Record<string, Value> = {};
		for (const token of tokens) {
			const index = token.indexOf('=');
			if (index < 0) continue;
			params[token.slice(0, index)] = this.literal_(token.slice(index + 1), scope);
		}
		let value = this.now_();
		if (params.set_date) value = moment(`${params.set_date} ${value.format(this.options_.timeFormat)}`, `${this.options_.dateFormat} ${this.options_.timeFormat}`);
		if (params.set_time) value = moment(`${value.format(this.options_.dateFormat)} ${params.set_time}`, [`${this.options_.dateFormat} ${this.options_.timeFormat}`, `${this.options_.dateFormat} HH:mm:ss`, `${this.options_.dateFormat} HH:mm`]);
		const units: [string, moment.unitOfTime.DurationConstructor][] = [
			['delta_years', 'years'], ['delta_months', 'months'], ['delta_days', 'days'],
			['delta_hours', 'hours'], ['delta_minutes', 'minutes'], ['delta_seconds', 'seconds'],
		];
		for (const [key, unit] of units) {
			if (params[key] !== undefined) value = value.add(Number(params[key]), unit);
		}
		const format = typeof params.format === 'string' ? params.format : `${this.options_.dateFormat} ${this.options_.timeFormat}`;
		return value.format(format);
	}

	private evaluate_(expr: string, scope: Record<string, Value>): Value {
		const tokens = tokenize(expr.trim());
		if (!tokens.length) return '';
		const [head, ...args] = tokens;
		const arg = (i: number) => this.literal_(args[i] ?? '', scope);
		// Operators may be written with or without quotes, e.g. (compare a "==" b)
		const operator = (i: number) => unquote(args[i] ?? '');

		switch (head) {
		case 'datetime':
			return this.datetime_(args, scope);
		case 'compare': {
			const compareFn = comparisonOperators[operator(1)];
			return compareFn ? compareFn(arg(0), arg(2)) : false;
		}
		case 'condition': {
			const op = operator(1);
			if (op === '&&' || op === 'and') return !!arg(0) && !!arg(2);
			if (op === '||' || op === 'or') return !!arg(0) || !!arg(2);
			return false;
		}
		case 'math': {
			const a = Number(arg(0));
			const b = Number(arg(2));
			switch (operator(1)) {
			case '+': return a + b;
			case '-': return a - b;
			case '*': return a * b;
			case '/': return b === 0 ? '' : a / b;
			case '**': return a ** b;
			case '%': return b === 0 ? '' : a % b;
			default: return '';
			}
		}
		case 'case': {
			const text = String(arg(1) ?? '');
			return operator(0) === 'upper' ? text.toUpperCase() : text.toLowerCase();
		}
		default:
			return tokens.length === 1 ? this.literal_(head, scope) : '';
		}
	}

	private renderNodes_(nodes: Node[], scope: Record<string, Value>): string {
		let output = '';
		for (const node of nodes) {
			if (node.kind === 'text') {
				output += node.text;
			} else if (node.kind === 'expr') {
				const value = this.evaluate_(node.expr, scope);
				output += value === null || value === undefined ? '' : String(value);
			} else if (node.name === 'if' || node.name === 'unless') {
				let condition = !!this.evaluate_(node.args, scope);
				if (node.name === 'unless') condition = !condition;
				output += this.renderNodes_(condition ? node.children : node.inverse, scope);
			} else if (node.name === 'repeat') {
				const count = Math.max(0, Math.min(1000, Math.floor(Number(this.evaluate_(node.args, scope)) || 0)));
				for (let i = 0; i < count; i++) output += this.renderNodes_(node.children, { ...scope, repeat_index: i });
			} else if (node.name === 'custom_datetime') {
				output += this.now_().format(this.renderNodes_(node.children, scope).trim());
			} else {
				output += this.renderNodes_(node.children, scope);
			}
		}
		return output;
	}

	public render(source: string) {
		return this.renderNodes_(parseNodes(source ?? ''), {});
	}
}
