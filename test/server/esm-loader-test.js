const fs                = require('fs');
const os                = require('os');
const path              = require('path');
const { execFileSync }  = require('child_process');
const { pathToFileURL } = require('url');
const { expect }        = require('chai');
const { load }          = require('../../lib/compiler/esm-loader');

const SOURCE_MAP_URL = 'data:application/json;base64,' +
    Buffer.from('{ "version": 3, "sources": ["missing.js"], "names": [], "mappings": "AAEA" }').toString('base64');

describe('ESM loader', () => {
    let dataDir = null;

    function getFileUrl (fileName) {
        return pathToFileURL(path.join(dataDir, fileName)).href;
    }

    before(() => {
        dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'testcafe-esm-loader-'));

        fs.writeFileSync(path.join(dataDir, 'commonjs.js'), 'module.exports = { commonJsValue: 1 };\n');
        fs.writeFileSync(path.join(dataDir, 'es-module.js'), 'export default \'esModuleValue\';\n');
        fs.writeFileSync(path.join(dataDir, 'commonjs-test.js'), 'fixture(\'Fixture\');\n\ntest(\'Test\', async () => {});\n');
        fs.writeFileSync(path.join(dataDir, 'flow-es-module.js'), '// @flow\ntype Value = string;\n\nexport const value: Value = \'flowValue\';\n');
        fs.writeFileSync(path.join(dataDir, 'es-module-with-source-map.js'), 'export default 1;\n//# sourceMappingURL=' + SOURCE_MAP_URL);
        fs.writeFileSync(path.join(dataDir, 'missing-source-map.mjs'), 'export default () => new Error(\'test\').stack;\n//# sourceMappingURL=missing.map\n');
        fs.writeFileSync(path.join(dataDir, 'missing-source.mjs'), 'export default () => new Error(\'test\').stack;\n//# sourceMappingURL=' + SOURCE_MAP_URL + '\n');
    });

    after(() => {
        fs.rmSync(dataDir, { recursive: true, force: true });
    });

    it('Should leave a CommonJS .js file without a format hint to Node.js', async () => {
        const defaultLoadResult = { format: 'commonjs', source: null };
        const result            = await load(getFileUrl('commonjs.js'), { format: null }, async () => defaultLoadResult);

        expect(result).equal(defaultLoadResult);
    });

    it('Should compile an ES module .js file without a format hint', async () => {
        const result = await load(getFileUrl('es-module.js'), { format: null }, async () => ({ format: 'module', source: null }));

        expect(result.format).eql('module');
        expect(result.shortCircuit).to.be.true;
        expect(result.source).contains('esModuleValue');
    });

    it('Should compile an ES module .js file that Node.js cannot parse', async () => {
        const result = await load(getFileUrl('flow-es-module.js'), { format: null }, async () => ({ format: 'commonjs', source: null }));

        expect(result.format).eql('module');
        expect(result.source).contains('flowValue');
    });

    it('Should keep the source map of a file without a trailing newline', async () => {
        const { source } = await load(getFileUrl('es-module-with-source-map.js'), { format: null });
        const sourceMap  = Buffer.from(source.split('base64,').pop(), 'base64').toString();

        expect(JSON.parse(sourceMap).sources).eql(['missing.js']);
    });

    it('Should keep the format hint and not detect the format', async () => {
        let defaultLoadCalled = false;

        const result = await load(getFileUrl('es-module.js'), { format: 'module' }, async () => {
            defaultLoadCalled = true;
        });

        expect(defaultLoadCalled).to.be.false;
        expect(result.format).eql('module');
        expect(result.source).contains('esModuleValue');
    });

    it('Should find the tests of a CommonJS test file each time the file is compiled', function () {
        this.timeout(30000);

        const compilerPath = require.resolve('../../lib/compiler');
        const testFilePath = path.join(dataDir, 'commonjs-test.js');
        const script       = `
            const Compiler = require(${JSON.stringify(compilerPath)});
            const getTests = () => new Compiler([${JSON.stringify(testFilePath)}], {}, { esm: true }).getTests();

            (async () => {
                const firstRunTests  = await getTests();
                const secondRunTests = await getTests();

                console.log(JSON.stringify([firstRunTests.length, secondRunTests.length]));
                process.exit(0);
            })();
        `;

        const output = execFileSync(process.execPath, ['--no-warnings', '-e', script], { encoding: 'utf8' });

        expect(JSON.parse(output)).eql([1, 1]);
    });

    it('Should not use the source map of an ES module if the map or its source file is missing', () => {
        const getStack = fileName => {
            const script = `
                require(${JSON.stringify(require.resolve('../../lib/utils/setup-sourcemap-support'))}).setupSourceMapSupport();
                process.setSourceMapsEnabled(true);

                import(${JSON.stringify(getFileUrl(fileName) + '?test')}).then(getStack => console.log(getStack.default()));
            `;

            return execFileSync(process.execPath, ['-e', script], { encoding: 'utf8' });
        };

        expect(getStack('missing-source-map.mjs')).contains('missing-source-map.mjs?test:1:');
        expect(getStack('missing-source.mjs')).contains('missing-source.mjs?test:1:');
    });
});
