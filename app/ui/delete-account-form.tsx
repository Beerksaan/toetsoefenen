"use client"

import { deleteAccount } from "@/app/actions/auth";
import { FormEvent, useState } from "react";

export function DeleteAccountForm() {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    if (!confirmed) {
      setError("Je moet het selectievakje aanvinken");
      return;
    }

    setLoading(true);
    setError("");

    try {
      await deleteAccount(password);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 border-t pt-6 mt-6">
      <div className="bg-red-50 border border-red-200 p-4 rounded">
        <h3 className="font-bold text-red-900 mb-2">⚠️ Account verwijderen</h3>
        <p className="text-red-800 text-sm mb-4">
          Dit kan NIET ongedaan gemaakt worden. Je account wordt permanent verwijderd.
        </p>

        {error && <p className="text-red-600 font-semibold mb-4">{error}</p>}

        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Voer je wachtwoord in ter bevestiging
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="border p-2 rounded w-full"
            placeholder="••••••••"
            required
          />
        </div>

        <div className="mb-4 flex items-center">
          <input
            type="checkbox"
            id="confirm"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="w-4 h-4"
          />
          <label htmlFor="confirm" className="ml-2 text-sm text-gray-700">
            Ik begrijp dat dit permanent is
          </label>
        </div>

        <button
          type="submit"
          disabled={loading || !confirmed}
          className="bg-red-600 text-white px-4 py-2 rounded disabled:opacity-50 hover:bg-red-700"
        >
          {loading ? "Verwijderen..." : "Ja, verwijder mijn account"}
        </button>
      </div>
    </form>
  );
}