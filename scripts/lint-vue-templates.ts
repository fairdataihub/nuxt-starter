/**
 * Checks Vue <template> blocks for two rules oxlint can't check yet
 * (oxlint only lints the <script> block of .vue files):
 *
 * - html-self-closing: elements with no content must self-close,
 *   e.g. <div></div> -> <div />, <img> -> <img />, <Foo></Foo> -> <Foo />.
 * - padding-line-between-tags: sibling tags on separate lines must have
 *   a blank line between them.
 *
 * These match the old eslint-plugin-vue settings. Remove this script once
 * oxlint supports template linting.
 *
 * Usage: node scripts/lint-vue-templates.ts [--fix]
 */
import { globSync, readFileSync, writeFileSync } from "node:fs";
import { parse } from "vue/compiler-sfc";

// Node types from @vue/compiler-core's NodeTypes enum.
const ELEMENT = 1;
const COMMENT = 3;

interface Loc {
  end: { offset: number };
  source: string;
  start: { column: number; line: number; offset: number };
}

interface TemplateNode {
  children?: TemplateNode[];
  isSelfClosing?: boolean;
  loc: Loc;
  props?: { loc: Loc }[];
  tag?: string;
  type: number;
}

interface Problem {
  column: number;
  fix: { end: number; start: number; text: string };
  line: number;
  message: string;
  rule: string;
}

const fix = process.argv.includes("--fix");

/** Elements whose whitespace-only content is meaningful. */
const WHITESPACE_SENSITIVE = new Set(["pre", "textarea"]);

const files = globSync("**/*.vue", {
  exclude: [
    "**/node_modules/**",
    ".nuxt/**",
    ".output/**",
    ".data/**",
    "dist/**",
  ],
});

/** Offset of the `>` that closes an element's start tag. */
function startTagEnd(source: string, node: TemplateNode): number {
  const props = node.props ?? [];
  const afterName = node.loc.start.offset + 1 + (node.tag?.length ?? 0);
  const from = props.length
    ? props[props.length - 1]!.loc.end.offset
    : afterName;

  return source.indexOf(">", from);
}

function checkSelfClosing(
  source: string,
  node: TemplateNode,
  out: Problem[],
  inPre: boolean,
) {
  if (node.isSelfClosing) {
    return;
  }

  const gt = startTagEnd(source, node);
  const end = node.loc.end.offset;
  // The end tag may be split across lines, e.g. "</NuxtLink\n>". Void
  // elements like <img> have no end tag, so their content is empty.
  const inner = source
    .slice(gt + 1, end)
    .replace(new RegExp(`</${node.tag}\\s*>$`), "");

  // Whitespace inside <pre> (including nested tags like <pre><code>) and
  // <textarea> renders or is the default value, so only treat those as empty
  // when there is nothing at all between the tags.
  const content =
    inPre || WHITESPACE_SENSITIVE.has(node.tag?.toLowerCase() ?? "")
      ? inner
      : inner.trim();

  if (content !== "") {
    return;
  }

  const space = /\s/.test(source[gt - 1] ?? "") ? "" : " ";

  out.push({
    column: node.loc.start.column,
    fix: { end, start: gt, text: `${space}/>` },
    line: node.loc.start.line,
    message: `<${node.tag}> has no content and should self-close.`,
    rule: "html-self-closing",
  });
}

function checkPadding(
  source: string,
  children: TemplateNode[],
  out: Problem[],
) {
  const elements = children.filter((child) => child.type === ELEMENT);

  for (let i = 1; i < elements.length; i++) {
    const prev = elements[i - 1]!;
    const next = elements[i]!;

    // Tags sharing a line are inline content; leave them alone.
    const gap = source.slice(prev.loc.end.offset, next.loc.start.offset);

    if (!gap.includes("\n")) {
      continue;
    }

    // Text or {{ interpolation }} between the tags means they aren't adjacent
    // siblings; a blank line there would be inserted into content.
    if (gap.replace(/<!--[\s\S]*?-->/g, "").trim() !== "") {
      continue;
    }

    // A comment between the tags belongs to the next tag, so the blank line
    // must come before the first comment.
    const firstComment = children.find(
      (child) =>
        child.type === COMMENT &&
        child.loc.start.offset > prev.loc.end.offset &&
        child.loc.end.offset < next.loc.start.offset,
    );
    const before = source.slice(
      prev.loc.end.offset,
      firstComment?.loc.start.offset ?? next.loc.start.offset,
    );

    // [ \t\r]: a CRLF blank line is "\r\n\r\n".
    if (/\n[ \t\r]*\n/.test(before)) {
      continue;
    }

    out.push({
      column: next.loc.start.column,
      fix: {
        end: prev.loc.end.offset,
        start: prev.loc.end.offset,
        // Match the file's line endings so CRLF files stay consistent.
        text: source.includes("\r\n") ? "\r\n" : "\n",
      },
      line: next.loc.start.line,
      message: `Expected a blank line before <${next.tag}>.`,
      rule: "padding-line-between-tags",
    });
  }
}

function walk(
  source: string,
  node: TemplateNode,
  out: Problem[],
  inPre = false,
) {
  const children = node.children ?? [];

  // A blank line between tags inside <pre> would render, so skip padding there.
  if (!inPre) {
    checkPadding(source, children, out);
  }

  for (const child of children) {
    if (child.type !== ELEMENT) {
      continue;
    }

    checkSelfClosing(source, child, out, inPre);
    walk(source, child, out, inPre || child.tag?.toLowerCase() === "pre");
  }
}

let remaining = 0;
let fixed = 0;

for (const file of files) {
  const source = readFileSync(file, "utf8");
  const { descriptor, errors } = parse(source, { filename: file });
  const { template } = descriptor;

  if (errors.length) {
    console.error(`${file}: could not parse template: ${errors[0]}`);
    remaining++;
    continue;
  }

  if (!template?.ast || (template.lang && template.lang !== "html")) {
    continue;
  }

  const problems: Problem[] = [];

  walk(source, template.ast as unknown as TemplateNode, problems);

  if (fix && problems.length) {
    // Apply from the end of the file backwards so earlier offsets stay valid.
    const output = [...problems]
      .sort((a, b) => b.fix.start - a.fix.start || b.fix.end - a.fix.end)
      .reduce(
        (text, { fix: edit }) =>
          text.slice(0, edit.start) + edit.text + text.slice(edit.end),
        source,
      );

    writeFileSync(file, output);
    fixed += problems.length;
    continue;
  }

  for (const problem of problems) {
    console.log(
      `${file}:${problem.line}:${problem.column}  ${problem.message}  vue/${problem.rule}`,
    );
  }

  remaining += problems.length;
}

if (fixed) {
  console.log(`Fixed ${fixed} template problem(s).`);
}

if (remaining) {
  console.log(
    `\n${remaining} template problem(s). Run with --fix to fix them.`,
  );
  process.exit(1);
}
