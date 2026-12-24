import { Dictionary } from 'lodash';
import { findSourceMap } from 'module';
import sourceMapSupport, { UrlAndMap } from 'source-map-support';

const fileContentsCache: Dictionary<string> = {};

function retrieveFile (fileName: string): string {
    return fileContentsCache[fileName];
}

function retrieveSourceMap (source: string): UrlAndMap | null {
    const sourceMap = source.startsWith('file:') && findSourceMap(source);

    return sourceMap ? { map: JSON.stringify(sourceMap.payload) } : null;
}

function setupSourceMapSupport (): void {
    sourceMapSupport.install({
        hookRequire:              true,
        handleUncaughtExceptions: false,
        environment:              'node',
        retrieveFile,
        retrieveSourceMap,
    });
}

export { setupSourceMapSupport, fileContentsCache };
