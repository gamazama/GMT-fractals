/**
 * The path tracer's importance map, built off the render thread (Stage G). The render worker
 * (MaterialController, grep CDF WORKER) sends the environment's composite as it reads it back from
 * the GPU (RGBA float, rows from straight down) and gets the tables back; it swaps them in and
 * resets the accumulation then. Building them took the render thread ~110 ms per sky change.
 * One message in flight at a time; the caller drops a result it no longer wants (its id).
 */
import { buildEnvCDFData, type EnvCDFData } from './env_cdf_build';

interface Request { id: number; data: Float32Array; width: number; height: number }

self.onmessage = (e: MessageEvent<Request>) => {
    const { id, data, width, height } = e.data;
    const cdf: EnvCDFData = buildEnvCDFData({ data, width, height, channels: 4, isByteData: false });
    (self as unknown as Worker).postMessage({ id, cdf }, [cdf.marginal.buffer, cdf.conditional.buffer, cdf.subMarginal.buffer, cdf.subConditional.buffer]);
};
