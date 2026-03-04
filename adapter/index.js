import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import adapterNode from '@sveltejs/adapter-node';
import ts from 'typescript';

/**
 * Transpile a TypeScript file to JavaScript ESM using the TypeScript compiler API.
 * @param {string} filePath
 * @returns {string}
 */
function transpileTS(filePath) {
	const source = readFileSync(filePath, 'utf-8');

	// If it's already JavaScript, return as-is
	if (filePath.endsWith('.js') || filePath.endsWith('.mjs')) {
		return source;
	}

	const result = ts.transpileModule(source, {
		compilerOptions: {
			module: ts.ModuleKind.ESNext,
			target: ts.ScriptTarget.ESNext,
			moduleResolution: ts.ModuleResolutionKind.Bundler,
			esModuleInterop: true,
			verbatimModuleSyntax: false
		},
		fileName: path.basename(filePath)
	});

	return result.outputText;
}

/**
 * Custom SvelteKit adapter wrapping adapter-node with crossws WebSocket support.
 *
 * When `websocket` is enabled, this adapter:
 * 1. Runs adapter-node's standard build
 * 2. Transpiles the WebSocket hooks file (TypeScript) into the build output
 * 3. Patches the generated server entry to attach crossws upgrade handling
 *
 * The hooks file should export crossws-compatible hooks (open, message, close, error, upgrade).
 * See adapter/ws-hooks.ts for the type definitions.
 *
 * @param {object} opts
 * @param {string} [opts.out='build'] - Build output directory
 * @param {boolean} [opts.precompress=true] - Precompress assets
 * @param {string} [opts.envPrefix=''] - Environment variable prefix
 * @param {boolean} [opts.websocket=false] - Enable WebSocket support
 * @param {string} [opts.websocketHooksPath='src/hooks.ws.ts'] - Path to module exporting WebSocket hooks
 * @returns {import('@sveltejs/kit').Adapter}
 */
export default function (opts = {}) {
	const {
		websocket = false,
		websocketHooksPath = 'src/hooks.ws.ts',
		out = 'build',
		precompress = true,
		envPrefix = '',
		...rest
	} = opts;

	// If WebSocket is disabled, just use adapter-node directly
	if (!websocket) {
		return adapterNode({ out, precompress, envPrefix, ...rest });
	}

	const nodeAdapter = adapterNode({ out, precompress, envPrefix, ...rest });

	return {
		name: 'adapter-node-ws',

		async adapt(builder) {
			// Step 1: Run the standard adapter-node build
			await nodeAdapter.adapt(builder);

			builder.log.minor('Adding WebSocket support');

			// Step 2: Transpile and copy the WebSocket hooks module into the build output
			const hooksAbsPath = path.resolve(websocketHooksPath);

			if (!existsSync(hooksAbsPath)) {
				builder.log.warn(
					`WebSocket hooks file not found at ${websocketHooksPath}. ` +
						'Creating a minimal placeholder. Add your hooks to enable WebSocket functionality.'
				);
				// Write a minimal no-op hooks file
				mkdirSync(`${out}/server`, { recursive: true });
				writeFileSync(
					`${out}/server/ws-hooks.js`,
					'// No WebSocket hooks configured\nexport default {};\n'
				);
			} else {
				const transpiledHooks = transpileTS(hooksAbsPath);
				mkdirSync(`${out}/server`, { recursive: true });
				writeFileSync(`${out}/server/ws-hooks.js`, transpiledHooks);
			}

			// Step 3: Patch the generated index.js to add WebSocket upgrade handling.
			//
			// adapter-node produces an index.js that:
			//   1. Creates `const httpServer = http.createServer()`
			//   2. Creates `const server = polka({ server: httpServer }).use(handler)`
			//   3. Calls `server.listen(...)` to start the server
			//
			// We inject WebSocket setup after step 2 (the `.use(handler)` line),
			// which hooks into httpServer's 'upgrade' event via crossws before
			// the server starts listening.

			const indexPath = `${out}/index.js`;
			let indexContent = readFileSync(indexPath, 'utf-8');

			// Add crossws and hooks imports at the top of the file
			const wsImport = [
				`import _crosswsNodeAdapter from 'crossws/adapters/node';`,
				`import * as _wsHooksModule from './server/ws-hooks.js';`
			].join('\n');
			indexContent = wsImport + '\n' + indexContent;

			// WebSocket setup code to inject
			const wsSetup = `
// --- WebSocket support via crossws ---
const _wsHooks = _wsHooksModule.default || _wsHooksModule;
const _wsAdapter = _crosswsNodeAdapter({ hooks: _wsHooks });
httpServer.on('upgrade', (req, socket, head) => {
	_wsAdapter.handleUpgrade(req, socket, head);
});
// --- End WebSocket support ---
`;

			// Insert the WebSocket setup after the polka `.use(handler);` line
			const polkaUsePattern = /\.use\(handler\);/;
			const match = indexContent.match(polkaUsePattern);

			if (match && match.index !== undefined) {
				const insertPos = match.index + match[0].length;
				indexContent =
					indexContent.slice(0, insertPos) + '\n' + wsSetup + indexContent.slice(insertPos);
			} else {
				// Fallback: insert before the socket_activation / listen block
				const listenPattern = /if \(socket_activation\)/;
				const listenMatch = indexContent.match(listenPattern);
				if (listenMatch && listenMatch.index !== undefined) {
					indexContent =
						indexContent.slice(0, listenMatch.index) +
						wsSetup +
						'\n' +
						indexContent.slice(listenMatch.index);
				} else {
					builder.log.warn(
						'Could not find insertion point for WebSocket setup in generated index.js. ' +
							'WebSocket support may not work correctly.'
					);
				}
			}

			writeFileSync(indexPath, indexContent);

			builder.log.minor('WebSocket support added successfully');
		},

		supports: {
			read: () => true
		}
	};
}
