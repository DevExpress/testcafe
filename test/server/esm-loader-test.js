const fs                = require('fs');
const os                = require('os');
const path              = require('path');
const { execFileSync }  = require('child_process');
const { pathToFileURL } = require('url');
const { expect }        = require('chai');
const { load }          = require('../../lib/compiler/esm-loader');

const PREVENT_MODULE_CACHING_SUFFIX = require('../../lib/compiler/prevent-module-caching-suffix');

describe('ESM loader', () => {
    let dataDir = null;

    function getFileUrl (fileName) {
        return pathToFileURL(path.join(dataDir, fileName)).href;
    }

    before(() => {
        dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'testcafe-esm-loader-'));

        fs.writeFileSync(path.join(dataDir, 'commonjs.js'), 'module.exports = { commonJsValue: 1 };\n');
        fs.writeFileSync(path.join(dataDir, 'es-module.js'), 'export default \'esModuleValue\';\n');
        fs.writeFileSync(path.join(dataDir, 'test-file.js'), 'fixture(\'Fixture\');\n\ntest(\'Test\', async () => {});\n');
        fs.writeFileSync(path.join(dataDir, 'missing-source-map.mjs'), 'export default () => new Error(\'test\').stack;\n//# sourceMappingURL=missing.map\n');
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

    it('Should keep the format hint and not detect the format', async () => {
        let defaultLoadCalled = false;

        const result = await load(getFileUrl('es-module.js'), { format: 'module' }, async () => {
            defaultLoadCalled = true;
        });

        expect(defaultLoadCalled).to.be.false;
        expect(result.format).eql('module');
        expect(result.source).contains('esModuleValue');
    });

    it('Should not detect the format of a test file', async () => {
        let defaultLoadCalled = false;

        const result = await load(`${getFileUrl('test-file.js')}?${PREVENT_MODULE_CACHING_SUFFIX}=1`, { format: null }, async () => {
            defaultLoadCalled = true;
        });

        expect(defaultLoadCalled).to.be.false;
        expect(result.format).eql('module');
        expect(result.source).contains('fixture');
    });

    it('Should not fail if the source map of an ES module is missing', () => {
        const script = `
            require(${JSON.stringify(require.resolve('../../lib/utils/setup-sourcemap-support'))}).setupSourceMapSupport();
            process.setSourceMapsEnabled(true);

            import(${JSON.stringify(getFileUrl('missing-source-map.mjs'))}).then(getStack => console.log(getStack.default()));
        `;

        const output = execFileSync(process.execPath, ['-e', script], { encoding: 'utf8' });

        expect(output).contains('missing-source-map.mjs:1:');
    });
});
