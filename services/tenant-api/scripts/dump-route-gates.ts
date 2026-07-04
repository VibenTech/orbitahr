import fs from 'fs';
import path from 'path';

// Monkey patch Layer constructor to preserve the original path parameter in Express 5 / router v2
const layerPath = require.resolve('/Users/lg96/Documents/GitHub/orbitahr/node_modules/.bun/router@2.2.0/node_modules/router/lib/layer.js');
const OriginalLayer = require(layerPath);

function PatchedLayer(this: any, path: any, options: any, fn: any) {
  if (!(this instanceof PatchedLayer)) {
    return new (PatchedLayer as any)(path, options, fn);
  }
  const instance = new OriginalLayer(path, options, fn);
  instance._customPath = path;
  return instance;
}
PatchedLayer.prototype = OriginalLayer.prototype;
Object.assign(PatchedLayer, OriginalLayer);
const cacheEntry = require.cache[layerPath];
if (cacheEntry) {
  cacheEntry.exports = PatchedLayer;
}

// Use require to prevent ESM import hoisting
const app = require('../src/app').default;

interface RouteGateInfo {
  method: string;
  path: string;
  gates: string[];
}

const routes: RouteGateInfo[] = [];

function cleanPath(p: any): string {
  if (!p) return '';
  if (typeof p !== 'string') return '';
  return p === '/' ? '' : p;
}

function traverse(stack: any[], prefix = '') {
  for (const layer of stack) {
    if (layer.route) {
      const routePath = cleanPath(layer._customPath);
      const fullPath = (prefix + routePath).replace(/\/+/g, '/');
      const methods = Object.keys(layer.route.methods).map(m => m.toUpperCase());
      
      const gates = layer.route.stack
        .map((s: any) => s.name || s.handle?.name || 'anonymous')
        .filter((name: string) => 
          name !== 'anonymous' && 
          name !== '<anonymous>' &&
          name !== 'bound' &&
          name !== 'router'
        );
      
      for (const method of methods) {
        routes.push({
          method,
          path: fullPath || '/',
          gates,
        });
      }
    } else if (layer.name === 'router' && layer.handle && layer.handle.stack) {
      const routerPath = cleanPath(layer._customPath);
      traverse(layer.handle.stack, prefix + routerPath);
    }
  }
}

if ((app as any).router && (app as any).router.stack) {
  traverse((app as any).router.stack);
}

// Sort by path, then method
routes.sort((a, b) => {
  if (a.path !== b.path) return a.path.localeCompare(b.path);
  return a.method.localeCompare(b.method);
});

const outputPath = path.join(__dirname, 'route-gates.baseline.json');
fs.writeFileSync(outputPath, JSON.stringify(routes, null, 2), 'utf-8');
console.log(`Successfully dumped ${routes.length} routes to ${outputPath}`);
