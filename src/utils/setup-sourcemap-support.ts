import { existsSync } from 'fs';
import { Dictionary } from 'lodash';
import { findSourceMap } from 'module';
import sourceMapSupport, { UrlAndMap } from 'source-map-support';

const fileContentsCache: Dictionary<string> = {};

function retrieveFile (fileName: string): string {
    return fileContentsCache[fileName];
}

function retrieveSourceMap (source: string): UrlAndMap | null {
    try {
        const sourceMap   = source.startsWith('file:') && findSourceMap(source);
        const isMapUsable = sourceMap && sourceMap.payload.sources.every(item => existsSync(new URL(item)));

        return isMapUsable ? { map: JSON.stringify(sourceMap.payload) } : null;
    }
    catch (_) {
        return null;
    }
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
