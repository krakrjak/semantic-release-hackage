"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.publish = exports.publishRCDocumentation = exports.postReleaseCandidate = exports.HACKAGE_CANDIDATES_URL = void 0;
const tslib_1 = require("tslib");
const axios_1 = tslib_1.__importDefault(require("axios"));
const exec_1 = require("./utils/exec");
const fs_1 = tslib_1.__importDefault(require("fs"));
exports.HACKAGE_CANDIDATES_URL = "https://hackage.haskell.org/packages/candidates";
const V2_HADDOCK_COMMAND = "cabal v2-haddock --haddock-for-hackage --enable-documentation";
const STACK_HADDOCK_COMMAND = "stack haddock --haddock-for-hackage";
const getStackDistDir = async () => {
    const { warn, output } = await (0, exec_1.runExecCommand)("stack path --dist-dir");
    if (warn) {
        console.warn(warn);
    }
    return output.trim();
};
const postReleaseCandidate = async (sdistPath, hackageToken) => {
    try {
        const headers = {
            Accept: "text/plain",
            Authorization: `X-ApiKey ${hackageToken}`,
            "Content-Type": "multipart/form-data",
        };
        const req = await axios_1.default.post(exports.HACKAGE_CANDIDATES_URL, { package: fs_1.default.createReadStream(sdistPath) }, { headers });
        return req.status;
    }
    catch (e) {
        throw e instanceof Error
            ? new Error(`You do not have access to POST a file to ${exports.HACKAGE_CANDIDATES_URL} , ${e.message}`)
            : e;
    }
};
exports.postReleaseCandidate = postReleaseCandidate;
const publishRCDocumentation = async (docsSdistPath, url, hackageToken) => {
    try {
        const headers = {
            Authorization: `X-ApiKey ${hackageToken}`,
            "Content-Encoding": "gzip",
            "Content-Type": "application/x-tar",
        };
        const req = await axios_1.default.put(url, fs_1.default.createReadStream(docsSdistPath), { headers });
        return req.status;
    }
    catch (e) {
        throw e instanceof Error
            ? new Error(`You do not have access to POST a documentation file to ${url} , ${e.message}`)
            : e;
    }
};
exports.publishRCDocumentation = publishRCDocumentation;
const publish = async ({ packageName, versionPrefix = "", publishDocumentation = false, useStack = false }, { logger, nextRelease, cwd }) => {
    const realCwd = cwd ?? process.cwd();
    logger.log("Current working directory: ", realCwd);
    const { version } = nextRelease;
    logger.log("Getting sdist path with version: ", version);
    const filename = `${packageName}-${versionPrefix}${version}.tar.gz`;
    const sdistPath = useStack ? `${await getStackDistDir()}/${filename}` : `${realCwd}/dist-newstyle/sdist/${filename}`;
    logger.log("Uploading sdist: ", sdistPath);
    logger.log("Post release candidate in hackage");
    const status = await (0, exports.postReleaseCandidate)(sdistPath, process.env.HACKAGE_TOKEN);
    if (status !== 200) {
        throw new Error(`Cannot post release candidate now, status: ${status}`);
    }
    logger.log("Checking publishDocumentation plugin configuration: ", publishDocumentation);
    if (publishDocumentation) {
        logger.log("Generating documentation");
        if (useStack) {
            logger.log("Using stack to generate documentation");
            const { warn, output } = await (0, exec_1.runExecCommand)(STACK_HADDOCK_COMMAND);
            if (warn) {
                logger.warn(warn);
            }
            logger.log(output);
        }
        else {
            logger.log("Using cabal to generate documentation");
            const { warn, output } = await (0, exec_1.runExecCommand)(V2_HADDOCK_COMMAND);
            if (warn) {
                logger.warn(warn);
            }
            logger.log(output);
        }
        logger.log("Publishing documentation");
        const docsFilename = `${packageName}-${versionPrefix}${version}-docs.tar.gz`;
        const docsSdistPath = useStack ? `${await getStackDistDir()}/${docsFilename}` : `${realCwd}/dist-newstyle/sdist/${docsFilename}`;
        const docsUrl = `https://hackage.haskell.org/package/${packageName}-${versionPrefix}${version}/candidate/docs`;
        logger.log("Publishing file: ", docsFilename, " from: ", docsSdistPath);
        const docStatus = await (0, exports.publishRCDocumentation)(docsSdistPath, docsUrl, process.env.HACKAGE_TOKEN);
        if (docStatus !== 200) {
            throw new Error(`Cannot post release candidate documentation now, status: ${status}`);
        }
    }
    logger.success("Publish done!");
};
exports.publish = publish;
//# sourceMappingURL=publish.js.map