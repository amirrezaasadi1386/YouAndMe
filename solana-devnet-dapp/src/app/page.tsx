'use client';

import { useCallback, useEffect, useState } from 'react';
import { LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, TransactionMessage, VersionedTransaction } from '@solana/web3.js';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';

export default function Home() {
  const { connection } = useConnection();
  const { publicKey, sendTransaction, connected } = useWallet();

  const [balance, setBalance] = useState<number | null>(null);
  const [destAddress, setDestAddress] = useState<string>('');
  const [isBusy, setIsBusy] = useState(false);
  const [status, setStatus] = useState<string>('');

  const canAct = connected && !!publicKey;

  const refreshBalance = useCallback(async () => {
    if (!publicKey) {
      setBalance(null);
      return;
    }
    const lamports = await connection.getBalance(publicKey);
    setBalance(lamports / LAMPORTS_PER_SOL);
  }, [connection, publicKey]);

  useEffect(() => {
    refreshBalance().catch(() => undefined);
  }, [refreshBalance]);

  const handleAirdrop = useCallback(async () => {
    if (!publicKey) return;
    setIsBusy(true);
    setStatus('Requesting airdrop...');
    try {
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
      const sig = await connection.requestAirdrop(publicKey, 1 * LAMPORTS_PER_SOL);
      await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight });
      await refreshBalance();
      setStatus(`Airdrop confirmed: ${sig}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setStatus(`Airdrop failed: ${message}`);
    } finally {
      setIsBusy(false);
    }
  }, [connection, publicKey, refreshBalance]);

  const simulateTransfer = useCallback(async () => {
    if (!publicKey) return;
    setIsBusy(true);
    setStatus('Simulating transfer 0.001 SOL...');
    try {
      const to = new PublicKey(destAddress);
      const ix = SystemProgram.transfer({
        fromPubkey: publicKey,
        toPubkey: to,
        lamports: Math.floor(0.001 * LAMPORTS_PER_SOL),
      });
      const { blockhash } = await connection.getLatestBlockhash();
      const messageV0 = new TransactionMessage({
        payerKey: publicKey,
        recentBlockhash: blockhash,
        instructions: [ix],
      }).compileToV0Message();
      const vtx = new VersionedTransaction(messageV0);
      const sim = await connection.simulateTransaction(vtx, { sigVerify: false, replaceRecentBlockhash: true });
      setStatus(`Simulation - err: ${sim.value.err ?? 'none'}, units: ${sim.value.unitsConsumed ?? 'n/a'}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setStatus(`Simulation failed: ${message}`);
    } finally {
      setIsBusy(false);
    }
  }, [connection, publicKey, destAddress]);

  const sendTransfer = useCallback(async () => {
    if (!publicKey) return;
    setIsBusy(true);
    setStatus('Sending transfer 0.001 SOL...');
    try {
      const to = new PublicKey(destAddress);
      const ix = SystemProgram.transfer({
        fromPubkey: publicKey,
        toPubkey: to,
        lamports: Math.floor(0.001 * LAMPORTS_PER_SOL),
      });
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
      const tx = new Transaction({ feePayer: publicKey, recentBlockhash: blockhash }).add(ix);
      const sig = await sendTransaction(tx, connection);
      await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight });
      await refreshBalance();
      setStatus(`Transfer confirmed: ${sig}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setStatus(`Transfer failed: ${message}`);
    } finally {
      setIsBusy(false);
    }
  }, [connection, publicKey, destAddress, sendTransaction, refreshBalance]);

  return (
    <div className="min-h-screen p-8 sm:p-20 grid grid-rows-[auto_1fr_auto] gap-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Solana Devnet dApp</h1>
        <WalletMultiButton />
      </header>

      <main className="flex flex-col gap-6">
        <div className="rounded-lg border p-4">
          <p className="text-sm opacity-80">
            This is a safe demo on Solana Devnet. Actions require explicit user approval in the wallet. Always verify transaction details before approving.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-lg border p-4 flex flex-col gap-3">
            <h2 className="font-medium">Account</h2>
            <div className="text-sm break-all">
              <div><span className="opacity-70">Status:</span> {connected ? 'Connected' : 'Disconnected'}</div>
              <div><span className="opacity-70">Public Key:</span> {publicKey?.toBase58() ?? '-'}</div>
              <div><span className="opacity-70">Balance (SOL):</span> {balance ?? '-'}</div>
            </div>
            <div className="flex gap-2">
              <button className="btn" onClick={refreshBalance} disabled={!canAct || isBusy}>Refresh</button>
              <button className="btn" onClick={handleAirdrop} disabled={!canAct || isBusy}>Airdrop 1 SOL</button>
            </div>
          </div>

          <div className="rounded-lg border p-4 flex flex-col gap-3">
            <h2 className="font-medium">Transfer 0.001 SOL</h2>
            <input
              className="w-full rounded border px-3 py-2 text-sm"
              placeholder="Destination address (Devnet)"
              value={destAddress}
              onChange={(e) => setDestAddress(e.target.value.trim())}
            />
            <div className="flex gap-2">
              <button className="btn" onClick={simulateTransfer} disabled={!canAct || isBusy || !destAddress}>Simulate</button>
              <button className="btn" onClick={sendTransfer} disabled={!canAct || isBusy || !destAddress}>Send</button>
            </div>
          </div>
        </div>

        {status && (
          <div className="rounded-lg border p-3 text-sm">
            {status}
          </div>
        )}
      </main>


    </div>
  );
}
