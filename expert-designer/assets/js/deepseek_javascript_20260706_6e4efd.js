#!/usr/bin/env node

/**
 * css-nester.js – Lightweight CSS refactoring CLI
 *
 * Converts flat CSS to nested, deduplicated, grouped, modern-nesting output.
 *
 * Usage:
 *   node css-nester.js --input style.css [--output out.css] [--prefix refactored-]
 *   node css-nester.js < style.css > out.css    # stdin/stdout
 *
 * Deps: postcss, postcss-selector-parser
 * Install: npm install postcss postcss-selector-parser
 */

const fs = require('fs');
const path = require('path');
const postcss = require('postcss');
const selectorParser = require('postcss-selector-parser');

// ------------------------------------------------------------------
// CLI argument parsing (zero dependencies)
// ------------------------------------------------------------------
function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {
    input: null,
    output: null,
    prefix: 'refactored-',
    maxNestingDepth: 4,
    dedupeLevel: 'medium', // low | medium | aggressive
    help: false,
  };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case '--input':
        opts.input = args[++i];
        break;
      case '--output':
        opts.output = args[++i];
        break;
      case '--prefix':
        opts.prefix = args[++i];
        break;
      case '--max-nesting-depth':
        opts.maxNestingDepth = parseInt(args[++i], 10) || 4;
        break;
      case '--dedupe-level':
        opts.dedupeLevel = args[++i];
        if (!['low', 'medium', 'aggressive'].includes(opts.dedupeLevel)) {
          console.error('Invalid --dedupe-level. Use low, medium, or aggressive.');
          process.exit(1);
        }
        break;
      case '--help':
      case '-h':
        opts.help = true;
        break;
      default:
        console.error(`Unknown argument: ${arg}`);
        process.exit(1);
    }
  }
  return opts;
}

// ------------------------------------------------------------------
// Utility: generate output path
// ------------------------------------------------------------------
function outputPath(inputPath, prefix) {
  const dir = path.dirname(inputPath);
  const ext = path.extname(inputPath);
  const base = path.basename(inputPath, ext);
  return path.join(dir, `${prefix}${base}${ext}`);
}

// ------------------------------------------------------------------
// Parse selectors into a structured object (using postcss-selector-parser)
// ------------------------------------------------------------------
function parseSelector(selectorStr) {
  const result = [];
  selectorParser((selectors) => {
    selectors.walk((node) => {
      if (node.type === 'selector') {
        // Convert back to string but preserve original structure
        result.push(String(node).trim());
      }
    });
  }).processSync(selectorStr);
  return result.length ? result[0] : selectorStr; // usually one
}

// ------------------------------------------------------------------
// Split a compound selector into parts (for nesting analysis)
// Returns array of selectors (like '.a', '.a:hover', '.a .b')
// Handles combinators and pseudo-classes.
// ------------------------------------------------------------------
function splitSelectors(selectorStr) {
  const parts = [];
  selectorParser((selectors) => {
    selectors.walk((node) => {
      if (node.type === 'selector') {
        let current = '';
        node.nodes.forEach((n, idx) => {
          if (n.type === 'combinator') {
            if (current) parts.push(current.trim());
            parts.push(n.value.trim()); // space, '>', '+', '~'
            current = '';
          } else if (n.type === 'pseudo' || n.type === 'class' || n.type === 'id' || n.type === 'tag' || n.type === 'universal' || n.type === 'attribute') {
            current += String(n);
          } else {
            current += String(n);
          }
        });
        if (current.trim()) parts.push(current.trim());
      }
    });
  }).processSync(selectorStr);
  return parts.filter(Boolean);
}

// ------------------------------------------------------------------
// Find common prefix of two selector part arrays (for nesting)
// Returns array of common parts
// ------------------------------------------------------------------
function commonPrefix(partsA, partsB) {
  const len = Math.min(partsA.length, partsB.length);
  const common = [];
  for (let i = 0; i < len; i++) {
    if (partsA[i] === partsB[i]) common.push(partsA[i]);
    else break;
  }
  return common;
}

// ------------------------------------------------------------------
// Build nesting tree from flat selectors
// We'll use a simple approach: for each selector, try to place it under
// a parent that shares the longest common prefix with other selectors.
// Respect max depth.
// ------------------------------------------------------------------
function buildNestingTree(selectors, maxDepth) {
  // map: selector string -> array of declaration nodes
  // We'll produce a tree: { selector: 'parent', children: [{suffix:'&...', declarations: []}, ...] }
  // First, sort by selector length (shorter first) as parents.
  const selList = Object.keys(selectors).sort((a, b) => a.length - b.length);
  const tree = {}; // key: parent selector, value: { selectors: [list], children: [] }

  // For each selector, try to find an existing parent that is a prefix.
  selList.forEach(sel => {
    const parts = splitSelectors(sel);
    let bestParent = null;
    let bestCommonLength = 0;

    // Find among existing roots (tree keys) the best matching prefix
    for (const parentSel of Object.keys(tree)) {
      const parentParts = splitSelectors(parentSel);
      const common = commonPrefix(parentParts, parts);
      if (common.length > bestCommonLength && common.length === parentParts.length) {
        // The parent is fully a prefix of the current selector
        bestParent = parentSel;
        bestCommonLength = common.length;
      }
    }

    // Depth check: number of nesting levels = parent depth + 1
    function getDepth(sel, depthMap) {
      if (!sel) return 0;
      return (depthMap[sel] || 0);
    }
    const parentDepth = bestParent ? getDepth(bestParent, depthMap) : 0;
    const newDepth = parentDepth + 1;
    if (bestParent && newDepth <= maxDepth) {
      // Nest under bestParent
      const suffixParts = parts.slice(bestCommonLength);
      // Build suffix selector (e.g., '&:hover' or '& .child')
      let suffix = '';
      if (suffixParts[0] && suffixParts[0].match(/^[>+~]$/)) {
        // Combinator at start after parent parts
        suffix = suffixParts.join(' ');
      } else if (suffixParts.length === 1 && suffixParts[0].startsWith(':')) {
        // Pseudo-class attached directly
        suffix = `&${suffixParts[0]}`;
      } else {
        // Space combinator assumed if no combinator specified
        suffix = `& ${suffixParts.join(' ')}`;
      }
      // Add to parent's children
      if (!tree[bestParent].children) tree[bestParent].children = [];
      tree[bestParent].children.push({
        suffix,
        declarations: selectors[sel],
        originalSelector: sel,
      });
    } else {
      // No suitable parent or depth exceeded – become a new root
      tree[sel] = {
        selectors: [sel],
        children: [],
        declarations: selectors[sel],
      };
    }
  });

  // depthMap: track depth of each root selector
  const depthMap = {};
  function assignDepths(root, currentDepth) {
    depthMap[root] = currentDepth;
    if (tree[root] && tree[root].children) {
      tree[root].children.forEach(child => {
        // child.suffix is like '&...' we store depth based on root depth +1
        depthMap[child.originalSelector] = currentDepth + 1;
      });
    }
  }
  Object.keys(tree).forEach(r => assignDepths(r, 0));

  return tree;
}

// ------------------------------------------------------------------
// Main transformation using PostCSS
// ------------------------------------------------------------------
async function transformCSS(cssString, opts) {
  const root = postcss.parse(cssString);

  // 1. Map all rules: collect selectors -> declarations (and comments)
  const selectorMap = {}; // selector string -> { declarations: [], comments: [], tokens: [] }
  root.walkRules(rule => {
    const selector = rule.selector;
    if (!selectorMap[selector]) {
      selectorMap[selector] = { declarations: [], comments: [] };
    }
    rule.walkDecls(decl => {
      // Mark token variables for special handling
      const isToken = decl.prop.startsWith('--');
      selectorMap[selector].declarations.push({
        prop: decl.prop,
        value: decl.value,
        important: decl.important,
        isToken,
      });
    });
    // Capture comments inside the rule (before, after, between declarations)
    let prev = rule.first;
    rule.each(node => {
      if (node.type === 'comment') {
        selectorMap[selector].comments.push(node.text);
      }
    });
  });

  // 2. Deduplication & grouping
  // Level: low -> only merge exact duplicate selectors (already done by map)
  // medium -> additionally group selectors with identical declarations into :is()
  // aggressive -> also use :where() for low specificity grouping

  // Build reverse map: normalized declarations string -> array of selectors
  const declarationGroups = {};
  const processedSelectors = new Set();

  for (const [sel, data] of Object.entries(selectorMap)) {
    // Normalize declarations for comparison: sort by prop, combine prop+value
    const declKey = data.declarations
      .map(d => `${d.prop}:${d.value}${d.important ? '!important' : ''}`)
      .sort()
      .join(';');
    if (!declarationGroups[declKey]) {
      declarationGroups[declKey] = [];
    }
    declarationGroups[declKey].push(sel);
  }

  const dedupedSelectorMap = {};

  // Build final selector map after grouping
  if (opts.dedupeLevel === 'aggressive' || opts.dedupeLevel === 'medium') {
    // Group selectors with identical declarations into :is()
    for (const [declKey, sels] of Object.entries(declarationGroups)) {
      if (sels.length === 1) {
        dedupedSelectorMap[sels[0]] = selectorMap[sels[0]];
      } else {
        // Create grouped selector like :is(.a, .b)
        const groupedSelector = `:is(${sels.join(',')})`;
        dedupedSelectorMap[groupedSelector] = {
          declarations: selectorMap[sels[0]].declarations, // all identical
          comments: [
            `/* Merged from selectors: ${sels.join(', ')} */`,
            ...selectorMap[sels[0]].comments,
          ],
          originalSelectors: sels,
        };
        // Mark original selectors as removed
        sels.forEach(s => processedSelectors.add(s));
      }
    }
    // For aggressive level, also consider using :where() for low-specificity.
    // For simplicity, we'll keep :is() but note that :where() could be an option.
  } else {
    // low: just use selectorMap as is (no grouping)
    Object.assign(dedupedSelectorMap, selectorMap);
  }

  // 3. Nesting conversion
  // We'll use the dedupedSelectorMap as our flat set.
  // Build nesting tree.
  const nestTree = buildNestingTree(dedupedSelectorMap, opts.maxNestingDepth);

  // 4. Generate output CSS using PostCSS nodes
  const resultRoot = postcss.root();

  // Helper: add a rule with declarations and comments
  function addRule(container, selector, declarations, comments = [], indent = '') {
    const rule = postcss.rule({ selector });
    // Prepend comments
    comments.forEach(c => rule.append(postcss.comment({ text: c })));
    declarations.forEach(d => {
      rule.append(postcss.decl({ prop: d.prop, value: d.value, important: d.important }));
    });
    container.append(rule);
  }

  // Function to recursively output nesting tree
  function outputTree(container, tree, depth = 0) {
    const indent = '  '.repeat(depth);
    for (const [rootSel, node] of Object.entries(tree)) {
      if (!node) continue;
      // Root selector: direct rule with its own declarations (if any) and then children
      const declarations = node.declarations || dedupedSelectorMap[rootSel]?.declarations || [];
      const comments = dedupedSelectorMap[rootSel]?.comments || [];
      if (declarations.length > 0 || node.children?.length) {
        // Create the parent rule
        const parentRule = postcss.rule({ selector: rootSel });
        // Add comments
        comments.forEach(c => parentRule.append(postcss.comment({ text: c })));
        // Add declarations (the parent's own declarations)
        declarations.forEach(d => {
          parentRule.append(postcss.decl({ prop: d.prop, value: d.value, important: d.important }));
        });

        // Add children (nested rules)
        if (node.children && node.children.length) {
          node.children.forEach(child => {
            const childRule = postcss.rule({ selector: child.suffix });
            const childData = dedupedSelectorMap[child.originalSelector] || selectorMap[child.originalSelector];
            if (childData) {
              childData.declarations.forEach(d => {
                childRule.append(postcss.decl({ prop: d.prop, value: d.value, important: d.important }));
              });
              childData.comments.forEach(c => childRule.append(postcss.comment({ text: c })));
            }
            parentRule.append(childRule);
          });
        }

        container.append(parentRule);
      }
    }
  }

  outputTree(resultRoot, nestTree);

  // Also keep any at-rules (like @media, @keyframes) and comments from original root
  // For simplicity, we only process style rules and preserve other nodes as-is.
  root.walk(node => {
    if (node.type === 'atrule' || (node.type === 'comment' && node.parent === root)) {
      resultRoot.append(node.clone());
    }
  });

  // 5. Optimize output: remove empty lines, ensure section separators
  // We'll just rely on PostCSS stringifier to produce clean CSS.

  let output = resultRoot.toString();

  // Add a header comment
  const header = `/* Refactored CSS - generated by css-nester (dedupe: ${opts.dedupeLevel}, max depth: ${opts.maxNestingDepth}) */\n`;
  output = header + output;

  return output;
}

// ------------------------------------------------------------------
// CLI entry point
// ------------------------------------------------------------------
(async function main() {
  const opts = parseArgs();
  if (opts.help) {
    console.log(`
css-nester.js – Lightweight CSS refactoring tool

Usage:
  node css-nester.js --input <file> [options]
  node css-nester.js < input.css > output.css

Options:
  --input <file>         Input CSS file (or use stdin)
  --output <file>        Output file (default: {prefix}{basename})
  --prefix <string>      Output filename prefix (default: refactored-)
  --max-nesting-depth N  Max nesting depth (default: 4)
  --dedupe-level <level> low | medium | aggressive (default: medium)
  --help, -h             Show this help
`);
    return;
  }

  let cssInput;
  if (opts.input) {
    cssInput = fs.readFileSync(opts.input, 'utf-8');
  } else {
    // Read from stdin
    cssInput = await new Promise((resolve) => {
      let data = '';
      process.stdin.setEncoding('utf-8');
      process.stdin.on('data', chunk => data += chunk);
      process.stdin.on('end', () => resolve(data));
    });
    if (!cssInput) {
      console.error('No input provided. Use --input file or pipe CSS to stdin.');
      process.exit(1);
    }
  }

  try {
    const outputCSS = await transformCSS(cssInput, opts);

    if (opts.output) {
      fs.writeFileSync(opts.output, outputCSS, 'utf-8');
      console.log(`Output written to ${opts.output}`);
    } else if (opts.input) {
      const outFile = outputPath(opts.input, opts.prefix);
      fs.writeFileSync(outFile, outputCSS, 'utf-8');
      console.log(`Output written to ${outFile}`);
    } else {
      // stdout
      process.stdout.write(outputCSS);
    }
  } catch (err) {
    console.error('Error processing CSS:', err.message);
    process.exit(1);
  }
})();