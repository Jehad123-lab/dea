// Phase C: reading a decoded method's own names. The translator has to know, for one method taken out of a minified bundle,
// which identifiers it reads from outside itself — those are the ones that must resolve to something the module can carry,
// and a single one that does not resolve is why a class stays on the recorded tape.
//
// A name is free when it is used and nothing inside that method binds it: not a parameter, not a `let`/`const`/`var` in the
// method, not a function declaration, not a catch parameter, not a class declared inside it, and not a property key
// (`a.b`, `{ b: 1 }`, `class X { b() {} }` read nothing). Scopes are tracked properly rather than as one flat set, because a
// name that is shadowed in an inner block must not be read as free — the module would then carry a dependency it does not
// actually need, or, worse, miss one it does.
//
// Round 91: two bindings JavaScript has that a method-by-method reader misses, both of which refused real classes in the
// lusion.co bundle. `var` is *function*-scoped, so a `var` written in a `for` head or an `if` body is bound for the whole
// function: `function _arrayLikeToArray(o,e){…for(var t=0,r=new Array(e);…);return r}` reads `r` after the loop, and reading it
// as a free name refused every library helper written that way. And `arguments` is bound inside every non-arrow function,
// which is how babel's own `_classCallCheck`/`parseSettings` and the splittype helpers read it. Neither is a guess: they are
// the language's own scoping rules, applied to the bundle's own bytes.

const SKIP_KEYS = new Set(['type', 'start', 'end', 'loc', 'range', 'leadingComments', 'trailingComments', 'innerComments', 'extra']);

/** The names a binding pattern binds (`e`, `{ a, b: c }`, `[d, ...rest]`, `e = 1`). */
export function boundNames(pattern: any): string[] {
  const out: string[] = [];
  const walk = (p: any) => {
    if (!p) return;
    switch (p.type) {
      case 'Identifier':
        out.push(p.name);
        break;
      case 'ObjectPattern':
        for (const prop of p.properties ?? []) walk(prop.type === 'RestElement' ? prop.argument : prop.value);
        break;
      case 'ArrayPattern':
        for (const el of p.elements ?? []) walk(el);
        break;
      case 'RestElement':
        walk(p.argument);
        break;
      case 'AssignmentPattern':
        walk(p.left);
        break;
      case 'TSParameterProperty':
        walk(p.parameter);
        break;
      default:
        break;
    }
  };
  walk(pattern);
  return out;
}

/**
 * The names a function body hoists: every `var` declared anywhere in it (a `for` head, an `if` body, a nested block), since
 * `var` binds to the function and not to the block it is written in. A nested function's, class's or field initialiser's `var`
 * belongs to that function, so the walk stops there.
 */
function hoistedVars(node: any): string[] {
  const out = new Set<string>();
  const walk = (n: any) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) {
      for (const c of n) walk(c);
      return;
    }
    const type = n.type;
    if (typeof type !== 'string') return;
    if (type === 'VariableDeclaration') {
      if (n.kind === 'var') for (const d of n.declarations ?? []) for (const name of boundNames(d.id)) out.add(name);
      return;
    }
    if (
      type === 'FunctionDeclaration' ||
      type === 'FunctionExpression' ||
      type === 'ArrowFunctionExpression' ||
      type === 'ClassMethod' ||
      type === 'ClassPrivateMethod' ||
      type === 'ObjectMethod' ||
      type === 'ClassDeclaration' ||
      type === 'ClassExpression' ||
      type === 'ClassProperty' ||
      type === 'ClassPrivateProperty'
    )
      return;
    for (const k of Object.keys(n)) {
      if (SKIP_KEYS.has(k) || k.startsWith('_')) continue;
      walk(n[k]);
    }
  };
  walk(node);
  return [...out];
}

/**
 * Every name `node` reads from outside itself. `seed` names are treated as bound (a caller that already knows the enclosing
 * scope, e.g. a class name used inside its own methods).
 */
export function freeNames(node: any, seed: string[] = []): Set<string> {
  const free = new Set<string>();

  const read = (n: any, scope: Set<string>) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) {
      for (const c of n) read(c, scope);
      return;
    }
    switch (n.type) {
      case 'Identifier':
        if (!scope.has(n.name)) free.add(n.name);
        return;
      case 'MemberExpression':
      case 'OptionalMemberExpression':
        read(n.object, scope);
        if (n.computed) read(n.property, scope);
        return;
      case 'ObjectProperty':
        if (n.computed) read(n.key, scope);
        read(n.value, scope);
        return;
      case 'ObjectMethod':
      case 'ClassMethod':
      case 'ClassPrivateMethod':
      case 'ClassProperty':
      case 'ClassPrivateProperty': {
        if (n.computed) read(n.key, scope);
        // a method reads the fields it is given: ObjectMethod's body belongs to a function scope (handled below)
        if (n.type === 'ObjectMethod' || n.type === 'ClassMethod' || n.type === 'ClassPrivateMethod') {
          const inner = new Set(scope);
          for (const name of boundNames(n.key)) inner.add(name);
          for (const p of n.params ?? []) for (const name of boundNames(p)) inner.add(name);
          // a method body is a function body: `arguments` and its own `var`s are bound for all of it
          inner.add('arguments');
          for (const name of hoistedVars(n.body)) inner.add(name);
          read(n.body, inner);
        } else {
          if (n.value) read(n.value, scope);
        }
        return;
      }
      case 'FunctionDeclaration':
      case 'FunctionExpression':
      case 'ArrowFunctionExpression': {
        const inner = new Set(scope);
        if (n.id) inner.add(n.id.name);
        for (const p of n.params ?? []) for (const name of boundNames(p)) inner.add(name);
        // `arguments` is bound inside every non-arrow function body; `var` is bound for the whole body, wherever it is written
        if (n.type !== 'ArrowFunctionExpression') inner.add('arguments');
        for (const name of hoistedVars(n.body)) inner.add(name);
        if (n.body?.type === 'BlockStatement') read(n.body, inner);
        else read(n.body, inner);
        return;
      }
      case 'ClassDeclaration':
      case 'ClassExpression': {
        const inner = new Set(scope);
        if (n.id) inner.add(n.id.name);
        if (n.superClass) read(n.superClass, scope);
        read(n.body, inner);
        return;
      }
      case 'VariableDeclaration': {
        // bound before the initialisers are read: a closure created in an initialiser can (and in a minified bundle does)
        // read the variable it is being assigned to — `let t = new Texture({…, onLoad: function () { t.needsUpdate = true } })`
        for (const d of n.declarations ?? []) for (const name of boundNames(d.id)) scope.add(name);
        for (const d of n.declarations ?? []) if (d.init) read(d.init, scope);
        return;
      }
      case 'BlockStatement': {
        const inner = new Set(scope);
        // a block's own bindings are in scope for the whole block, not from the statement that declares them: a closure created
        // above `const r = this` reads the same `r` that is declared below it (OrbitControls' constructor is written that way),
        // so the block's declarations are bound before its statements are read. A hoisted function is the same story.
        for (const s of n.body ?? []) {
          if (s.type === 'VariableDeclaration' && s.kind !== 'var') for (const d of s.declarations ?? []) for (const name of boundNames(d.id)) inner.add(name);
          if (s.type === 'FunctionDeclaration' && s.id?.name) inner.add(s.id.name);
        }
        for (const s of n.body ?? []) read(s, inner);
        return;
      }
      case 'SwitchStatement': {
        read(n.discriminant, scope);
        const inner = new Set(scope);
        for (const c of n.cases ?? []) read(c, inner);
        return;
      }
      case 'CatchClause': {
        const inner = new Set(scope);
        for (const name of boundNames(n.param)) inner.add(name);
        read(n.body, inner);
        return;
      }
      case 'ForStatement': {
        const inner = new Set(scope);
        if (n.init) read(n.init, inner);
        if (n.test) read(n.test, inner);
        if (n.update) read(n.update, inner);
        read(n.body, inner);
        return;
      }
      case 'ForInStatement':
      case 'ForOfStatement': {
        const inner = new Set(scope);
        read(n.right, scope);
        if (n.left?.type === 'VariableDeclaration') read(n.left, inner);
        else read(n.left, scope);
        read(n.body, inner);
        return;
      }
      case 'LabeledStatement':
        read(n.body, scope);
        return;
      case 'UnaryExpression':
        // Round 91: `typeof X` on a bare name is not a read of X — JavaScript evaluates a name under `typeof` without throwing
        // when nothing declares it, which is exactly how a bundled library asks `typeof jQuery !== "undefined"`. Counting it as a
        // dependency refused lusion.co's vimeo wrapper (and with it the reel section, the home page and every tunnel) over three
        // names the browser was never meant to have. `typeof a.b` *does* read `a`, so only a bare name is skipped.
        if (n.operator === 'typeof' && n.argument?.type === 'Identifier') return;
        read(n.argument, scope);
        return;
      case 'BreakStatement':
      case 'ContinueStatement':
      case 'MetaProperty':
      case 'ThisExpression':
      case 'Super':
      case 'StringLiteral':
      case 'NumericLiteral':
      case 'BooleanLiteral':
      case 'NullLiteral':
      case 'RegExpLiteral':
      case 'Directive':
      case 'DirectiveLiteral':
        return;
      default: {
        for (const key of Object.keys(n)) {
          if (SKIP_KEYS.has(key) || key.startsWith('_')) continue;
          // types are not code
          if (/^(typeAnnotation|typeParameters|returnType|superTypeParameters|implements)$/.test(key)) continue;
          read(n[key], scope);
        }
      }
    }
  };

  read(node, new Set(seed));
  return free;
}

/** The class's own fields (declared properties and the `this.x = …` writes in its constructor) and its methods by name. */ export function classMembers(
  classNode: any,
): { fields: string[]; methods: Map<string, any>; constructor: any | null } {
  const fields = new Set<string>();
  const methods = new Map<string, any>();
  let ctor: any = null;
  for (const m of classNode?.body?.body ?? []) {
    if (m.type === 'ClassProperty' || m.type === 'ClassPrivateProperty') {
      if (m.key?.type === 'Identifier') fields.add(m.key.name);
      continue;
    }
    if (m.type === 'ClassMethod' || m.type === 'ClassPrivateMethod') {
      if (m.kind === 'constructor') ctor = m;
      if (m.key?.type === 'Identifier') methods.set(m.key.name, m);
    }
  }
  // `this._material = …` in the constructor or in any method: a field the class creates for itself
  for (const node of ctor ? [ctor] : []) {
    const writes = freeNames({ type: 'BlockStatement', body: node.body?.body ?? [] });
    void writes;
    const scan = (n: any) => {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n)) {
        for (const c of n) scan(c);
        return;
      }
      if (
        n.type === 'AssignmentExpression' &&
        n.left?.type === 'MemberExpression' &&
        n.left.object?.type === 'ThisExpression' &&
        n.left.property?.type === 'Identifier'
      )
        fields.add(n.left.property.name);
      for (const k of Object.keys(n)) {
        if (SKIP_KEYS.has(k) || k.startsWith('_')) continue;
        scan(n[k]);
      }
    };
    scan(node.body);
  }
  return { fields: [...fields], methods, constructor: ctor };
}

/**
 * The names a whole declaration binds: every declarator of a `const a = 1, b = 2` statement, a class's or function's own
 * name. A decoded declaration is seeded with these, so a statement that declares two names never reads its own sibling as a
 * free name (which is how a bundle's `const t = 1, o = 2` once became a gap).
 */
export function declaredNames(node: any): string[] {
  if (!node) return [];
  if (node.type === 'VariableDeclaration') {
    const out: string[] = [];
    for (const d of node.declarations ?? []) out.push(...boundNames(d.id));
    return out;
  }
  if ((node.type === 'ClassDeclaration' || node.type === 'FunctionDeclaration') && node.id?.name) return [node.id.name];
  return [];
}
