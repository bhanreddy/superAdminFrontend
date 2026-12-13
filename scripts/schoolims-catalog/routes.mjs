// Read Express declarations without loading server.js, credentials or a database.
import { readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';

export function readApi(root) {
  const visited = new Set();
  const routes = [];
  function scan(file, prefix = '', owner = 'router') {
    const source = readFileSync(file, 'utf8');
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
    const name = relative(root, file);
    visited.add(name);
    const imports = new Map();
    for (const node of tree.statements) {
      if (!ts.isImportDeclaration(node) || !node.moduleSpecifier.text.startsWith('.')) continue;
      const target = resolve(dirname(file), node.moduleSpecifier.text);
      const clause = node.importClause;
      if (clause?.name) imports.set(clause.name.text, target);
      for (const item of clause?.namedBindings?.elements || []) imports.set(item.name.text, target);
    }
    // The compiler router is imported dynamically inside its release check.
    if (owner === 'app') imports.set('createCompilerRouter', join(root, 'routes/intelligenceCompilerRoutes.js'));
    const readHelper = /\/(examIntelligence|teacherMarksAnalysis)Routes\.js$/.test(file);
    const location = node => name + ':' + (1 + tree.getLineAndCharacterOfPosition(node.getStart()).line);
    function paths(node) {
      if (ts.isStringLiteralLike(node)) return [node.text];
      if (ts.isArrayLiteralExpression(node)) return node.elements.flatMap(paths);
      for (let loop = node.parent; loop; loop = loop.parent) {
        if (!ts.isForOfStatement(loop) || !ts.isArrayLiteralExpression(loop.expression)) continue;
        const binding = loop.initializer.declarations[0].name;
        const key = ts.isIdentifier(binding) ? binding.text : binding.elements[0].name.text;
        return loop.expression.elements.map(item => {
          const value = ts.isArrayLiteralExpression(item) ? item.elements[0].text : item.text;
          if (node.text === key) return value;
          if (ts.isTemplateExpression(node) && node.templateSpans[0].expression.text === key)
            return node.head.text + value + node.templateSpans[0].literal.text;
          throw Error('Unknown route loop at ' + location(node));
        });
      }
      throw Error('Unknown route at ' + location(node));
    }
    function visit(node) {
      if (ts.isCallExpression(node)) {
        const call = node.expression.getText();
        const args = node.arguments;
        if (call === owner + '.use') {
          const last = args.at(-1);
          const identifier = ts.isCallExpression(last) ? last.expression.getText() : last.getText();
          const target = imports.get(identifier);
          if (target?.includes('/routes/')) {
            const mount = ts.isStringLiteralLike(args[0]) ? args[0].text : '';
            scan(target, (prefix + mount).replace(/\/$/, ''), basename(target) === 'mediaRoutes.js' ? identifier : 'router');
          }
        }
        const verb = readHelper && call === 'read' ? 'get' : call.startsWith(owner + '.') && call.slice(owner.length + 1);
        if (/^(get|post|put|patch|delete|head|options|all)$/.test(verb)) {
          if (readHelper && args[0].getText() === 'path') return;
          for (const path of paths(args[0])) {
            const url = (prefix + path).replace(/\/$/, '') || '/';
            routes.push({ method: verb.toUpperCase(), url, source: location(node),
              module: basename(file).replace(/(Routes|\.routes)?\.js$/, ''), path, owner });
          }
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(tree);
  }
  scan(join(root, 'server.js'), '', 'app');
  for (const f of readdirSync(join(root, 'routes'))) {
    if (f.endsWith('.js') && !visited.has('routes/' + f)) throw Error('Review unmounted router ' + f);
  }
  return routes;
}
