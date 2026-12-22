const path              = require('path');
const { pathToFileURL } = require('url');
const { expect }        = require('chai');
const { load }          = require('../../lib/compiler/esm-loader');

const DATA_DIR = path.join(__dirname, './data/esm-loader');

function getFileUrl (fileName) {
    return pathToFileURL(path.join(DATA_DIR, fileName)).href;
}

describe('ESM loader', () => {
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
});
