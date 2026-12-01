module.exports = {
    presets: [
        ['@babel/preset-env', { targets: { node: 'current' } }],
        ['@babel/preset-react', { runtime: 'automatic' }]
    ],
    env: {
        test: {
            // Jest runs CommonJS, where import.meta is a syntax error. Vite replaces import.meta.env at build time;
            // in tests, read it from process.env so modules that use it (e.g. GeminiProvider) can be imported.
            plugins: [() => ({
                visitor: {
                    MetaProperty(path) {
                        if (path.node.meta.name === 'import') {
                            path.replaceWithSourceString('({ env: process.env })');
                        }
                    }
                }
            })]
        }
    }
};
