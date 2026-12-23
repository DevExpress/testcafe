const { expect }        = require('chai');
const wrapTestFunction  = require('../../lib/api/wrap-test-function');
const AssertionExecutor = require('../../lib/assertions/executor');
const BaseTestRunMock   = require('./helpers/base-test-run-mock');

class TestRunMock extends BaseTestRunMock {
    executeCommand (command, callsite) {
        return new AssertionExecutor(command, 0, callsite).run();
    }
}

describe('Test run finalization', () => {
    let testRun = null;

    beforeEach(async () => {
        testRun = new TestRunMock();

        await wrapTestFunction(async t => {
            // NOTE: an awaited snapshot property leaves such a record
            testRun.observedCallsites.snapshotPropertyCallsites['callsite'] = { callsites: [{}], checked: false };

            await t.expect(1).eql(1);
        })(testRun);

        await testRun._finalizeTestRun(testRun.id);
    });

    it('Should release observed callsites', () => {
        expect(testRun.observedCallsites.snapshotPropertyCallsites).eql({});
    });

    it('Should release the test controller', () => {
        expect(testRun.controller).to.be.null;
    });
});
