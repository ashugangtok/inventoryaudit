"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface Snapshot {
  id: number;
  filename: string;
  uploadedAt: string;
  rowCount: number;
}

export default function HomePage() {
  const router = useRouter();
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/snapshots")
      .then((r) => r.json())
      .then(setSnapshots);
  }, []);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/snapshots", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed");
      router.push(`/snapshots/${data.snapshotId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-8">
      <section className="rounded-lg border bg-white p-6">
        <h1 className="text-xl font-semibold">Upload Antz export</h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload the animal report CSV exported from Antz to start (or continue) an enclosure audit.
        </p>
        <label className="mt-4 inline-block cursor-pointer rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">
          {uploading ? "Uploading..." : "Choose CSV file"}
          <input type="file" accept=".csv" className="hidden" onChange={handleUpload} disabled={uploading} />
        </label>
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      </section>

      <section className="rounded-lg border bg-white p-6">
        <h2 className="text-lg font-semibold">Snapshots</h2>
        {snapshots.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No snapshots yet. Upload a CSV above.</p>
        ) : (
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="border-b text-left text-slate-500">
                <th className="py-2">Filename</th>
                <th className="py-2">Uploaded</th>
                <th className="py-2">Rows</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody>
              {snapshots.map((s) => (
                <tr key={s.id} className="border-b last:border-0">
                  <td className="py-2">{s.filename}</td>
                  <td className="py-2">{new Date(s.uploadedAt).toLocaleString()}</td>
                  <td className="py-2">{s.rowCount}</td>
                  <td className="py-2 text-right">
                    <a href={`/snapshots/${s.id}`} className="mr-4 text-blue-600 hover:underline">
                      Review
                    </a>
                    <a href={`/api/snapshots/${s.id}/export`} className="text-blue-600 hover:underline">
                      Export
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
