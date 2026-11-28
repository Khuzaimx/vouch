import {
  createPublicClient,
  http,
  type PublicClient,
  type Log,
  type Address
} from "viem";
import { avalancheFuji } from "viem/chains";

export function getFujiPublicClient(rpcUrl?: string): PublicClient {
  return createPublicClient({
    chain: avalancheFuji,
    transport: http(rpcUrl || "https://api.avax-test.network/ext/bc/C/rpc", {
      retryCount: 5,
      retryDelay: 1000
    })
  });
}

export interface ChunkedGetLogsOptions {
  client: PublicClient;
  address?: Address | Address[];
  events?: any[];
  fromBlock: bigint;
  toBlock: bigint;
  chunkSize?: bigint;
}

/**
 * Reads logs in chunks (default 2000 blocks) to respect public RPC limits.
 */
export async function getChunkedLogs(options: ChunkedGetLogsOptions): Promise<Log[]> {
  const { client, address, fromBlock, toBlock, chunkSize = 2000n } = options;
  const allLogs: Log[] = [];

  for (let current = fromBlock; current <= toBlock; current += chunkSize) {
    const chunkEnd = current + chunkSize - 1n < toBlock ? current + chunkSize - 1n : toBlock;
    try {
      const logs = await client.getLogs({
        address,
        fromBlock: current,
        toBlock: chunkEnd
      });
      allLogs.push(...logs);
    } catch (err) {
      console.warn(`[getChunkedLogs] Error fetching logs ${current}..${chunkEnd}, retrying with smaller chunk...`, err);
      // Half chunk retry
      const mid = current + (chunkEnd - current) / 2n;
      const logs1 = await client.getLogs({ address, fromBlock: current, toBlock: mid });
      const logs2 = await client.getLogs({ address, fromBlock: mid + 1n, toBlock: chunkEnd });
      allLogs.push(...logs1, ...logs2);
    }
  }

  return allLogs;
}

