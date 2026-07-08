"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";

interface EnclosureSummary {
  site: string;
  sectionName: string;
  enclosureName: string;
  systemCount: number;
  identifierHintCount: number;
  auditedCount: number;
  physicalCount: number | null;
  extraAnimalsCount: number;
  countStatus: "pending" | "match" | "mismatch" | "reconciled";
  notes: string | null;
  auditedAt: string | null;
}

interface ExtraAnimal {
  id: number;
  commonName: string | null;
  gender: string | null;
  identifierNotes: string | null;
  remarks: string | null;
  recordedAt: string;
}

interface Animal {
  id: number;
  antzAnimalId: string | null;
  commonName: string | null;
  scientificName: string | null;
  microChip: string | null;
  ringNumber: string | null;
  identifierType: string | null;
  identifierValue: string | null;
  gender: string | null;
  auditIdentifierStatus: "present" | "missing" | "not_applicable" | null;
  auditRemarks: string | null;
  site: string | null;
  sectionName: string | null;
  enclosureName: string | null;
  transferSite: string | null;
  transferSectionName: string | null;
  transferEnclosureName: string | null;
  transferRemarks: string | null;
}

function countBadge(status: EnclosureSummary["countStatus"]) {
  const styles = {
    pending: "bg-slate-100 text-slate-600",
    match: "bg-green-100 text-green-700",
    mismatch: "bg-red-100 text-red-700",
    reconciled: "bg-blue-100 text-blue-700",
  };
  const labels = { pending: "Pending", match: "Match", mismatch: "Mismatch", reconciled: "Reconciled" };
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${styles[status]}`}>{labels[status]}</span>;
}

export default function ReviewPage() {
  const { id } = useParams<{ id: string }>();
  const [enclosures, setEnclosures] = useState<EnclosureSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<EnclosureSummary | null>(null);
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [physicalCountInput, setPhysicalCountInput] = useState("");
  const [notesInput, setNotesInput] = useState("");
  const [filterSite, setFilterSite] = useState("");
  const [filterSection, setFilterSection] = useState("");
  const [filterEnclosure, setFilterEnclosure] = useState("");
  const [extraAnimals, setExtraAnimals] = useState<ExtraAnimal[]>([]);
  const [newExtra, setNewExtra] = useState({ commonName: "", gender: "", identifierNotes: "", remarks: "" });
  const [transferringId, setTransferringId] = useState<number | null>(null);
  const [transferDraft, setTransferDraft] = useState({ site: "", sectionName: "", enclosureName: "", remarks: "" });

  const loadEnclosures = useCallback(() => {
    fetch(`/api/snapshots/${id}/enclosures`)
      .then((r) => r.json())
      .then((data) => {
        setEnclosures(data);
        setLoading(false);
      });
  }, [id]);

  useEffect(() => {
    loadEnclosures();
  }, [loadEnclosures]);

  function selectEnclosure(enc: EnclosureSummary) {
    setSelected(enc);
    setPhysicalCountInput(enc.physicalCount?.toString() ?? "");
    setNotesInput(enc.notes ?? "");
    setNewExtra({ commonName: "", gender: "", identifierNotes: "", remarks: "" });
    setTransferringId(null);
    const params = new URLSearchParams({
      site: enc.site,
      section: enc.sectionName,
      enclosure: enc.enclosureName,
    });
    fetch(`/api/snapshots/${id}/animals?${params.toString()}`)
      .then((r) => r.json())
      .then(setAnimals);
    loadExtraAnimals(enc);
  }

  function loadExtraAnimals(enc: EnclosureSummary) {
    const params = new URLSearchParams({
      snapshotId: id,
      site: enc.site,
      section: enc.sectionName,
      enclosure: enc.enclosureName,
    });
    fetch(`/api/extra-animals?${params.toString()}`)
      .then((r) => r.json())
      .then(setExtraAnimals);
  }

  async function addExtraAnimal() {
    if (!selected) return;
    await fetch("/api/extra-animals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        snapshotId: Number(id),
        site: selected.site,
        sectionName: selected.sectionName,
        enclosureName: selected.enclosureName,
        commonName: newExtra.commonName || null,
        gender: newExtra.gender || null,
        identifierNotes: newExtra.identifierNotes || null,
        remarks: newExtra.remarks || null,
      }),
    });
    setNewExtra({ commonName: "", gender: "", identifierNotes: "", remarks: "" });
    loadExtraAnimals(selected);
    loadEnclosures();
  }

  async function deleteExtraAnimal(extraId: number) {
    await fetch(`/api/extra-animals/${extraId}`, { method: "DELETE" });
    if (selected) loadExtraAnimals(selected);
    loadEnclosures();
  }

  async function saveCount(physicalCount: number | null) {
    if (!selected) return;
    await fetch("/api/enclosures", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        snapshotId: Number(id),
        site: selected.site,
        sectionName: selected.sectionName,
        enclosureName: selected.enclosureName,
        physicalCount,
        notes: notesInput || null,
      }),
    });
    loadEnclosures();
    setSelected((prev) => {
      if (!prev) return prev;
      let countStatus: EnclosureSummary["countStatus"] = "pending";
      if (physicalCount !== null) {
        if (physicalCount === prev.systemCount) countStatus = "match";
        else if (physicalCount - prev.systemCount === prev.extraAnimalsCount && prev.extraAnimalsCount > 0) {
          countStatus = "reconciled";
        } else {
          countStatus = "mismatch";
        }
      }
      return { ...prev, physicalCount, countStatus };
    });
  }

  async function savePhysicalCount() {
    const physicalCount = physicalCountInput === "" ? null : parseInt(physicalCountInput, 10);
    await saveCount(Number.isFinite(physicalCount) ? physicalCount : null);
  }

  async function confirmCount() {
    if (!selected) return;
    setPhysicalCountInput(selected.systemCount.toString());
    await saveCount(selected.systemCount);
  }

  async function markAllPresent() {
    const targets = animals.filter((a) => a.auditIdentifierStatus === null);
    if (targets.length === 0) return;
    setAnimals((prev) =>
      prev.map((a) => (a.auditIdentifierStatus === null ? { ...a, auditIdentifierStatus: "present" } : a))
    );
    await Promise.all(
      targets.map((a) =>
        fetch(`/api/animals/${a.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ auditIdentifierStatus: "present" }),
        })
      )
    );
    loadEnclosures();
  }

  async function setAnimalIdentifierStatus(
    animalId: number,
    status: "present" | "missing" | "not_applicable"
  ) {
    setAnimals((prev) =>
      prev.map((a) => (a.id === animalId ? { ...a, auditIdentifierStatus: status } : a))
    );
    await fetch(`/api/animals/${animalId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ auditIdentifierStatus: status }),
    });
    loadEnclosures();
  }

  function openTransfer(a: Animal) {
    setTransferringId(a.id);
    setTransferDraft({
      site: a.transferSite ?? "",
      sectionName: a.transferSectionName ?? "",
      enclosureName: a.transferEnclosureName ?? "",
      remarks: a.transferRemarks ?? "",
    });
  }

  function cancelTransfer() {
    setTransferringId(null);
  }

  async function saveTransfer(animalId: number) {
    if (!transferDraft.site || !transferDraft.sectionName || !transferDraft.enclosureName) return;
    await fetch(`/api/animals/${animalId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transfer: transferDraft }),
    });
    setTransferringId(null);
    if (selected) selectEnclosure(selected);
    loadEnclosures();
  }

  async function clearTransfer(animalId: number) {
    await fetch(`/api/animals/${animalId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transfer: null }),
    });
    setTransferringId(null);
    if (selected) selectEnclosure(selected);
    loadEnclosures();
  }

  async function saveRemarks(animalId: number, remarks: string) {
    setAnimals((prev) => prev.map((a) => (a.id === animalId ? { ...a, auditRemarks: remarks } : a)));
    const animal = animals.find((a) => a.id === animalId);
    await fetch(`/api/animals/${animalId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        auditIdentifierStatus: animal?.auditIdentifierStatus ?? null,
        auditRemarks: remarks,
      }),
    });
  }

  const totalAnimals = enclosures.reduce((sum, e) => sum + e.systemCount, 0);
  const totalAudited = enclosures.reduce((sum, e) => sum + e.auditedCount, 0);

  // An enclosure is "complete" once its physical count has been checked AND every
  // animal in it has an identifier audit mark. Sites/sections roll up the same way:
  // complete only when every enclosure underneath them is complete.
  const isEnclosureComplete = (e: EnclosureSummary) =>
    (e.countStatus === "match" || e.countStatus === "reconciled") && e.auditedCount === e.systemCount;

  function rollupStats(keyFn: (e: EnclosureSummary) => string) {
    const groups = new Map<string, EnclosureSummary[]>();
    for (const e of enclosures) {
      const key = keyFn(e);
      const arr = groups.get(key) ?? [];
      arr.push(e);
      groups.set(key, arr);
    }
    let completed = 0;
    for (const group of groups.values()) {
      if (group.every(isEnclosureComplete)) completed += 1;
    }
    return { total: groups.size, completed };
  }

  const siteStats = rollupStats((e) => e.site);
  const sectionStats = rollupStats((e) => `${e.site}||${e.sectionName}`);
  const enclosureStats = {
    total: enclosures.length,
    completed: enclosures.filter(isEnclosureComplete).length,
  };

  const siteOptions = Array.from(new Set(enclosures.map((e) => e.site))).sort();

  const transferSectionScope = enclosures.filter((e) => !transferDraft.site || e.site === transferDraft.site);
  const transferSectionOptions = Array.from(new Set(transferSectionScope.map((e) => e.sectionName))).sort();
  const transferEnclosureScope = transferSectionScope.filter(
    (e) => !transferDraft.sectionName || e.sectionName === transferDraft.sectionName
  );
  const transferEnclosureOptions = Array.from(new Set(transferEnclosureScope.map((e) => e.enclosureName))).sort();

  const sectionScope = enclosures.filter((e) => !filterSite || e.site === filterSite);
  const sectionOptions = Array.from(new Set(sectionScope.map((e) => e.sectionName))).sort();
  const enclosureScope = sectionScope.filter((e) => !filterSection || e.sectionName === filterSection);
  const enclosureOptions = Array.from(new Set(enclosureScope.map((e) => e.enclosureName))).sort();

  const filteredEnclosures = enclosures.filter(
    (e) =>
      (!filterSite || e.site === filterSite) &&
      (!filterSection || e.sectionName === filterSection) &&
      (!filterEnclosure || e.enclosureName === filterEnclosure)
  );
  const filtersActive = Boolean(filterSite || filterSection || filterEnclosure);

  function handleSiteChange(value: string) {
    setFilterSite(value);
    setFilterSection("");
    setFilterEnclosure("");
  }

  function handleSectionChange(value: string) {
    setFilterSection(value);
    setFilterEnclosure("");
  }

  function handleEnclosureChange(value: string) {
    setFilterEnclosure(value);
    if (value) {
      const match = enclosures.find(
        (e) =>
          e.enclosureName === value &&
          (!filterSite || e.site === filterSite) &&
          (!filterSection || e.sectionName === filterSection)
      );
      if (match) selectEnclosure(match);
    }
  }

  if (loading) return <p>Loading...</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-lg border bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-6">
          <div>
            <div className="text-xs font-medium uppercase text-slate-500">Sites</div>
            <div className="text-lg font-semibold text-slate-900">
              {siteStats.completed} / {siteStats.total}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium uppercase text-slate-500">Sections</div>
            <div className="text-lg font-semibold text-slate-900">
              {sectionStats.completed} / {sectionStats.total}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium uppercase text-slate-500">Enclosures</div>
            <div className="text-lg font-semibold text-slate-900">
              {enclosureStats.completed} / {enclosureStats.total}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium uppercase text-slate-500">Animals audited</div>
            <div className="text-lg font-semibold text-slate-900">
              {totalAudited} / {totalAnimals}
            </div>
          </div>
        </div>
        <a
          href={`/api/snapshots/${id}/export`}
          className="shrink-0 rounded-md bg-slate-900 px-4 py-2 text-center text-sm font-medium text-white hover:bg-slate-700"
        >
          Export audited file
        </a>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.4fr]">
        <div className={`rounded-lg border bg-white ${selected ? "hidden lg:block" : ""}`}>
          <div className="grid grid-cols-1 gap-2 border-b p-3 sm:grid-cols-3">
            <select
              value={filterSite}
              onChange={(e) => handleSiteChange(e.target.value)}
              className="rounded border px-2 py-1 text-sm"
            >
              <option value="">All sites</option>
              {siteOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={filterSection}
              onChange={(e) => handleSectionChange(e.target.value)}
              className="rounded border px-2 py-1 text-sm"
            >
              <option value="">All sections</option>
              {sectionOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={filterEnclosure}
              onChange={(e) => handleEnclosureChange(e.target.value)}
              className="rounded border px-2 py-1 text-sm"
            >
              <option value="">All enclosures</option>
              {enclosureOptions.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
          </div>
          <div className={filtersActive ? "" : "max-h-[64vh] overflow-y-auto"}>
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b text-left text-slate-500">
                <th className="px-3 py-2">Site / Enclosure</th>
                <th className="px-3 py-2">Count</th>
                <th className="px-3 py-2">Audited</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {filteredEnclosures.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-3 py-6 text-center text-sm text-slate-500">
                    No enclosures match this filter.
                  </td>
                </tr>
              )}
              {filteredEnclosures.map((enc) => {
                const key = `${enc.site}||${enc.sectionName}||${enc.enclosureName}`;
                const isSelected =
                  selected &&
                  selected.site === enc.site &&
                  selected.sectionName === enc.sectionName &&
                  selected.enclosureName === enc.enclosureName;
                return (
                  <tr
                    key={key}
                    onClick={() => selectEnclosure(enc)}
                    className={`cursor-pointer border-b last:border-0 hover:bg-slate-50 ${
                      isSelected ? "bg-blue-50" : ""
                    }`}
                  >
                    <td className="px-3 py-2">
                      <div className="font-medium">{enc.enclosureName}</div>
                      <div className="text-xs text-slate-500">
                        {enc.site} &middot; {enc.sectionName}
                      </div>
                    </td>
                    <td className="px-3 py-2">{enc.systemCount}</td>
                    <td className="px-3 py-2">
                      {enc.auditedCount}/{enc.systemCount}
                    </td>
                    <td className="px-3 py-2">
                      {countBadge(enc.countStatus)}
                      {enc.extraAnimalsCount > 0 && (
                        <span className="ml-1 text-xs text-amber-700">+{enc.extraAnimalsCount}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>

        <div className={`rounded-lg border bg-white p-4 ${selected ? "" : "hidden lg:block"}`}>
          {!selected ? (
            <p className="text-sm text-slate-500">Select an enclosure on the left to audit it.</p>
          ) : (
            <div className="space-y-4">
              <button
                onClick={() => setSelected(null)}
                className="text-sm text-blue-600 hover:underline lg:hidden"
              >
                ← Back to list
              </button>
              <div>
                <h3 className="text-lg font-semibold">{selected.enclosureName}</h3>
                <p className="text-sm text-slate-500">
                  {selected.site} &middot; {selected.sectionName}
                </p>
              </div>

              <div className="flex flex-wrap items-end gap-3 rounded-md bg-slate-50 p-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600">System count</label>
                  <div className="mt-1 text-sm font-semibold">{selected.systemCount}</div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600">Physical count</label>
                  <input
                    type="number"
                    className="mt-1 w-24 rounded border px-2 py-1 text-sm"
                    value={physicalCountInput}
                    onChange={(e) => setPhysicalCountInput(e.target.value)}
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-600">Notes</label>
                  <input
                    type="text"
                    className="mt-1 w-full rounded border px-2 py-1 text-sm"
                    value={notesInput}
                    onChange={(e) => setNotesInput(e.target.value)}
                    placeholder="Optional remarks about the count"
                  />
                </div>
                <button
                  onClick={savePhysicalCount}
                  className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700"
                >
                  Save
                </button>
                <button
                  onClick={confirmCount}
                  className="rounded-md border border-green-600 px-3 py-1.5 text-sm font-medium text-green-700 hover:bg-green-50"
                  title="Set physical count to match the system count and save"
                >
                  Confirm count matches
                </button>
                {countBadge(selected.countStatus)}
              </div>

              {selected.physicalCount !== null && selected.physicalCount > selected.systemCount && (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-medium text-amber-900">
                      {selected.physicalCount - selected.systemCount} more animal(s) found on-site than in
                      the system — record who they are
                    </h4>
                  </div>
                  <div className="mt-2 space-y-2">
                    {extraAnimals.map((ea) => (
                      <div
                        key={ea.id}
                        className="flex items-start justify-between gap-2 rounded border bg-white p-2 text-xs"
                      >
                        <div>
                          <div className="font-medium">
                            {ea.commonName || "(species not noted)"} &middot; {ea.gender || "gender unknown"}
                          </div>
                          <div className="text-slate-500">
                            {ea.identifierNotes || "No identifier recorded"}
                          </div>
                          {ea.remarks && <div className="text-slate-500">{ea.remarks}</div>}
                        </div>
                        <button
                          onClick={() => deleteExtraAnimal(ea.id)}
                          className="shrink-0 text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <input
                      type="text"
                      placeholder="Species / common name"
                      value={newExtra.commonName}
                      onChange={(e) => setNewExtra({ ...newExtra, commonName: e.target.value })}
                      className="rounded border px-2 py-1 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Gender"
                      value={newExtra.gender}
                      onChange={(e) => setNewExtra({ ...newExtra, gender: e.target.value })}
                      className="rounded border px-2 py-1 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Identifier (chip/ring/etc.)"
                      value={newExtra.identifierNotes}
                      onChange={(e) => setNewExtra({ ...newExtra, identifierNotes: e.target.value })}
                      className="rounded border px-2 py-1 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Remarks"
                      value={newExtra.remarks}
                      onChange={(e) => setNewExtra({ ...newExtra, remarks: e.target.value })}
                      className="rounded border px-2 py-1 text-xs"
                    />
                  </div>
                  <button
                    onClick={addExtraAnimal}
                    className="mt-2 rounded bg-amber-600 px-3 py-1 text-xs font-medium text-white hover:bg-amber-700"
                  >
                    + Add extra animal found
                  </button>
                </div>
              )}

              <datalist id="transfer-site-options">
                {siteOptions.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              <datalist id="transfer-section-options">
                {transferSectionOptions.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              <datalist id="transfer-enclosure-options">
                {transferEnclosureOptions.map((e) => (
                  <option key={e} value={e} />
                ))}
              </datalist>

              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium text-slate-700">
                  Animals ({animals.filter((a) => a.auditIdentifierStatus !== null).length}/{animals.length}{" "}
                  audited)
                </h4>
                <button
                  onClick={markAllPresent}
                  disabled={animals.every((a) => a.auditIdentifierStatus !== null)}
                  className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  Mark all unmarked as Present
                </button>
              </div>

              <div className="max-h-[50vh] space-y-2 overflow-y-auto">
                {animals.map((a) => {
                  const identifierOnRecord =
                    a.microChip || a.ringNumber || a.identifierValue
                      ? [
                          a.microChip && `Chip: ${a.microChip}`,
                          a.ringNumber && `Ring: ${a.ringNumber}`,
                          a.identifierValue && `${a.identifierType ?? "ID"}: ${a.identifierValue}`,
                        ]
                          .filter(Boolean)
                          .join(", ")
                      : "None recorded";
                  return (
                    <div key={a.id} className="rounded border p-3 text-sm">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="font-medium">{a.commonName ?? a.scientificName}</div>
                          <div className="text-xs text-slate-500">
                            #{a.antzAnimalId} &middot; {a.gender}
                          </div>
                        </div>
                        <div className="max-w-[14rem] break-all text-right text-xs text-slate-500">
                          {identifierOnRecord}
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <div className="flex gap-1">
                          {(["present", "missing", "not_applicable"] as const).map((status) => (
                            <button
                              key={status}
                              onClick={() => setAnimalIdentifierStatus(a.id, status)}
                              className={`rounded px-2 py-1 text-xs font-medium ${
                                a.auditIdentifierStatus === status
                                  ? status === "present"
                                    ? "bg-green-600 text-white"
                                    : status === "missing"
                                    ? "bg-red-600 text-white"
                                    : "bg-slate-500 text-white"
                                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                              }`}
                            >
                              {status === "present" ? "Present" : status === "missing" ? "Missing" : "N/A"}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          defaultValue={a.auditRemarks ?? ""}
                          onBlur={(e) => saveRemarks(a.id, e.target.value)}
                          className="min-w-[8rem] flex-1 rounded border px-2 py-1 text-xs"
                          placeholder="Remarks"
                        />
                      </div>

                      <div className="mt-2 text-xs">
                        {transferringId === a.id ? (
                          <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
                            <input
                              type="text"
                              list="transfer-site-options"
                              placeholder="Site"
                              value={transferDraft.site}
                              onChange={(e) =>
                                setTransferDraft({
                                  ...transferDraft,
                                  site: e.target.value,
                                  sectionName: "",
                                  enclosureName: "",
                                })
                              }
                              className="rounded border px-1 py-0.5"
                            />
                            <input
                              type="text"
                              list="transfer-section-options"
                              placeholder="Section"
                              value={transferDraft.sectionName}
                              onChange={(e) =>
                                setTransferDraft({
                                  ...transferDraft,
                                  sectionName: e.target.value,
                                  enclosureName: "",
                                })
                              }
                              className="rounded border px-1 py-0.5"
                            />
                            <input
                              type="text"
                              list="transfer-enclosure-options"
                              placeholder="Enclosure"
                              value={transferDraft.enclosureName}
                              onChange={(e) =>
                                setTransferDraft({ ...transferDraft, enclosureName: e.target.value })
                              }
                              className="rounded border px-1 py-0.5"
                            />
                            <input
                              type="text"
                              placeholder="Remarks (optional)"
                              value={transferDraft.remarks}
                              onChange={(e) => setTransferDraft({ ...transferDraft, remarks: e.target.value })}
                              className="rounded border px-1 py-0.5"
                            />
                            <div className="col-span-2 flex gap-2 sm:col-span-4">
                              <button
                                onClick={() => saveTransfer(a.id)}
                                className="rounded bg-purple-600 px-2 py-0.5 text-white hover:bg-purple-700"
                              >
                                Move
                              </button>
                              <button onClick={cancelTransfer} className="text-slate-500 hover:underline">
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : a.transferEnclosureName ? (
                          <div>
                            <span className="font-medium text-purple-700">
                              Moved to {a.transferSite} / {a.transferSectionName} / {a.transferEnclosureName}
                            </span>
                            <button
                              onClick={() => openTransfer(a)}
                              className="ml-2 text-blue-600 hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => clearTransfer(a.id)}
                              className="ml-2 text-red-600 hover:underline"
                            >
                              Undo
                            </button>
                          </div>
                        ) : (
                          <button onClick={() => openTransfer(a)} className="text-blue-600 hover:underline">
                            Transfer
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
