"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { api } from "@/lib/api";

const formatNGN = (amount: number) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount || 0);

export default function AdminDashboard() {
  const router = useRouter();
  const { user, token, logout } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  const [requisitions, setRequisitions] = useState<any[]>([]);
  const [archivedReqs, setArchivedReqs] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<
    "pending" | "archiveEdited" | "all" | "archive" | "team" | "profile"
  >("pending");
  const [profileName, setProfileName] = useState(user?.name || "");
  const [eSignaturePreview, setESignaturePreview] = useState(user?.eSignature || "");
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Team management (second admin & procurement officer)
  const [admins, setAdmins] = useState<any[]>([]);
  const [officers, setOfficers] = useState<any[]>([]);
  const [resetTarget, setResetTarget] = useState<any>(null);
  const [resetPassword, setResetPassword] = useState("");

  // Forced password reset state
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // Admin Edit & Approval Modal state
  const [editingReq, setEditingReq] = useState<any>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPurpose, setEditPurpose] = useState("");
  const [editItems, setEditItems] = useState<any[]>([]);
  const [editSupplierId, setEditSupplierId] = useState("");
  const [editTax, setEditTax] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState(false);

  // Reject with optional reason modal state
  const [rejectingReq, setRejectingReq] = useState<any>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  // Officer-edited, deleted PO, & site notifications
  const [officerEditedAlerts, setOfficerEditedAlerts] = useState<any[]>([]);
  const [deletedAlerts, setDeletedAlerts] = useState<any[]>([]);
  const [siteAlerts, setSiteAlerts] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (!token) {
      router.push("/login");
      return;
    }
    if (user?.requiresPasswordChange) {
      setShowPasswordModal(true);
    }
  }, [token, user, router]);

  const handleLogout = () => {
    router.replace("/");
    setTimeout(() => {
      logout();
    }, 50);
  };

  const fetchData = async () => {
    if (!token) return;
    try {
      const [reqsData, archiveData, catsData, supsData, adminsData, officersData, deletedData, siteNoticeData] = await Promise.all([
        api.get("/procurement/requisitions?isArchived=false"),
        api.get("/procurement/archive"),
        api.get("/procurement/categories"),
        api.get("/procurement/suppliers"),
        api.get("/procurement/admins"),
        api.get("/procurement/officers"),
        api.get("/procurement/deleted-notices"),
        api.get("/procurement/site-notices"),
      ]);
      setAdmins(adminsData);
      setOfficers(officersData);
      setRequisitions(reqsData);
      setArchivedReqs(archiveData);
      setCategories(catsData);
      setSuppliers(supsData);
      setDeletedAlerts(deletedData || []);
      setSiteAlerts(siteNoticeData || []);

      const editedForAdmin = (reqsData || []).filter(
        (r: any) =>
          Boolean(r.adminChangeNotice) &&
          r.approvalStatus === "PENDING_ADMIN" &&
          (!r.assignedAdminId || r.assignedAdminId === user?.id)
      );
      setOfficerEditedAlerts(editedForAdmin);
    } catch (error) {
      console.error("Failed to fetch admin dashboard data", error);
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      alert("Password must be at least 6 characters.");
      return;
    }
    setIsUpdatingPassword(true);
    try {
      await api.patch("/auth/change-password", { newPassword });
      alert("Password updated! Welcome to the Admin Portal.");
      setShowPasswordModal(false);
      useAuthStore.getState().updateUser({ requiresPasswordChange: false });
      setNewPassword("");
    } catch {
      alert("Failed to update password. Please try again.");
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const openEditModal = (req: any) => {
    setEditingReq(req);
    setEditTitle(req.title || "");
    setEditPurpose(req.purposeOfUse || "");
    setEditSupplierId(req.supplierId || "");
    setEditTax(req.tax || 0);
    setEditItems(
      req.items.map((item: any) => ({
        description: item.description,
        quantity: item.quantity,
        receivedQuantity: item.receivedQuantity || 0,
        unit: item.unit,
        categoryId: item.categoryId,
        unitPrice: item.unitPrice || 0,
      }))
    );
  };

  const handleAddItem = () => {
    setEditItems([
      ...editItems,
      {
        description: "",
        quantity: 1,
        unit: "tons",
        categoryId: categories[0]?.id || "",
        unitPrice: 0,
      },
    ]);
  };

  const handleRemoveItem = (idx: number) => {
    if (editItems.length <= 1) return;
    setEditItems(editItems.filter((_, i) => i !== idx));
  };

  const handleItemChange = (idx: number, field: string, value: any) => {
    const updated = [...editItems];
    updated[idx] = { ...updated[idx], [field]: value };
    setEditItems(updated);
  };

  const handleSaveChanges = async () => {
    if (!editingReq) return;
    setIsProcessing(true);
    try {
      await api.patch(`/procurement/requisitions/${editingReq.id}/review`, {
        title: editTitle,
        purposeOfUse: editPurpose,
        supplierId: editSupplierId || undefined,
        tax: Number(editTax),
        items: editItems.map((it) => ({
          ...it,
          quantity: Number(it.quantity),
          unitPrice: Number(it.unitPrice),
        })),
      });
      alert("PO changes saved.");
      fetchData();
    } catch (err: any) {
      alert(err.message || "Failed to save PO changes.");
    } finally {
      setIsProcessing(false);
    }
  };

  const openRejectModal = (req: any) => {
    setRejectingReq(req);
    setRejectionReason("");
  };

  const handleDecision = async (
    reqId: string,
    decision: "APPROVED" | "REJECTED",
    reason?: string
  ) => {
    setIsProcessing(true);
    try {
      // Save any pending edits first if modal is open
      if (editingReq && editingReq.id === reqId) {
        await api.patch(`/procurement/requisitions/${reqId}/review`, {
          title: editTitle,
          purposeOfUse: editPurpose,
          supplierId: editSupplierId || undefined,
          tax: Number(editTax),
          items: editItems.map((it) => ({
            ...it,
            quantity: Number(it.quantity),
            unitPrice: Number(it.unitPrice),
          })),
        });
      }
      await api.patch(`/procurement/requisitions/${reqId}/admin-decision`, {
        decision,
        reason,
      });
      alert(`Purchase Order ${decision}!`);
      setEditingReq(null);
      setRejectingReq(null);
      setRejectionReason("");
      fetchData();
    } catch (err: any) {
      alert(err.message || "Failed to submit decision.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUnarchive = async (reqId: string) => {
    try {
      await api.patch(`/procurement/requisitions/${reqId}/unarchive`, {});
      alert("PO retrieved from archive to active list.");
      fetchData();
    } catch {
      alert("Failed to retrieve PO.");
    }
  };

  if (!mounted || !token) return null;

  // Filter POs specifically assigned to this Admin
  const myAssignedPOs = requisitions.filter(
    (r) =>
      !r.wasUnarchived &&
      r.assignedAdminId === user?.id &&
      r.approvalStatus === "PENDING_ADMIN"
  );
  const archiveEditedPOs = requisitions.filter(
    (r) =>
      r.wasUnarchived &&
      r.approvalStatus === "PENDING_ADMIN" &&
      (!r.assignedAdminId || r.assignedAdminId === user?.id)
  );
  const myHistoryPOs = requisitions.filter((r) => r.assignedAdminId === user?.id);

  const editSubtotal = editItems.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0),
    0
  );
  const editTaxAmount = editSubtotal * (Number(editTax || 0) / 100);
  const editGrandTotal = editSubtotal + editTaxAmount;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Top Navbar */}
      <header className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center shadow">
        <div>
          <h1 className="text-xl font-bold tracking-tight">UniProcure — Higher Admin Portal</h1>
          <p className="text-xs text-slate-400">{user?.email}</p>
        </div>
        <div className="flex items-center gap-3 relative">
          <button
            type="button"
            onClick={() => setShowNotifications((prev) => !prev)}
            className="relative bg-slate-800 hover:bg-slate-700 px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-1.5"
            title="Notifications"
          >
            <span>🔔</span>
            <span className="hidden sm:inline">Notifications</span>
            {officerEditedAlerts.length + deletedAlerts.length + siteAlerts.length > 0 && (
              <span className="bg-red-600 text-white text-xs font-bold px-1.5 py-0.5 rounded-full leading-none">
                {officerEditedAlerts.length + deletedAlerts.length + siteAlerts.length}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 top-12 w-96 max-w-[90vw] bg-white text-slate-900 rounded-xl shadow-2xl border z-50 p-4 space-y-3">
              <div className="flex justify-between items-center border-b pb-2">
                <h3 className="font-bold text-sm">Notifications</h3>
                {officerEditedAlerts.length + deletedAlerts.length + siteAlerts.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await Promise.all([
                          ...officerEditedAlerts.map((req) =>
                            api.patch(
                              `/procurement/requisitions/${req.id}/acknowledge-admin-notice`,
                              {}
                            )
                          ),
                          ...deletedAlerts.map((req) =>
                            api.patch(
                              `/procurement/requisitions/${req.id}/acknowledge-delete-notice`,
                              {}
                            )
                          ),
                          ...siteAlerts.map((s) =>
                            api.patch(`/procurement/sites/${s.id}/acknowledge-notice`, {})
                          ),
                        ]);
                      } catch {
                        // ignore
                      }
                      setOfficerEditedAlerts([]);
                      setDeletedAlerts([]);
                      setSiteAlerts([]);
                      setShowNotifications(false);
                      fetchData();
                    }}
                    className="text-xs text-indigo-600 hover:underline font-semibold"
                  >
                    Mark all as read
                  </button>
                )}
              </div>

              {officerEditedAlerts.length + deletedAlerts.length + siteAlerts.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  No new notifications.
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {siteAlerts.map((s) => (
                    <div
                      key={`site-${s.id}`}
                      className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-1"
                    >
                      <div className="flex justify-between items-center gap-2">
                        <p className="font-bold text-xs text-slate-900">{s.name}</p>
                        <span className="text-[10px] bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded font-semibold">
                          Site Update
                        </span>
                      </div>
                      <p className="text-xs text-amber-900">{s.adminSiteNotice}</p>
                    </div>
                  ))}
                  {deletedAlerts.map((req) => (
                    <div
                      key={`del-${req.id}`}
                      className="bg-red-50 border border-red-200 rounded-lg p-3 space-y-1"
                    >
                      <div className="flex justify-between items-center gap-2">
                        <p className="font-bold text-xs text-slate-900">{req.title}</p>
                        <span className="text-[10px] bg-red-200 text-red-900 px-1.5 py-0.5 rounded font-semibold">
                          Deleted by Officer
                        </span>
                      </div>
                      <p className="text-xs text-red-800">
                        <strong>Reason:</strong> {req.deletionReason}
                      </p>
                    </div>
                  ))}
                  {officerEditedAlerts.map((req) => (
                    <button
                      key={req.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(req.wasUnarchived ? "archiveEdited" : "pending");
                        setShowNotifications(false);
                      }}
                      className="w-full text-left bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg p-3 space-y-1 transition-colors"
                    >
                      <div className="flex justify-between items-center gap-2">
                        <p className="font-bold text-xs text-slate-900">{req.title}</p>
                        {req.wasUnarchived && (
                          <span className="text-[10px] bg-indigo-200 text-indigo-900 px-1.5 py-0.5 rounded font-semibold">
                            Archive Edited
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-indigo-800">{req.adminChangeNotice}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            onClick={handleLogout}
            className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded text-sm font-medium"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 space-y-6">
        {/* Tabs */}
        <div className="flex gap-3 border-b pb-3">
          <button
            onClick={() => setActiveTab("pending")}
            className={`px-4 py-2 rounded-lg font-medium text-sm ${
              activeTab === "pending"
                ? "bg-indigo-600 text-white"
                : "bg-white text-slate-700 border"
            }`}
          >
            Awaiting My Approval ({myAssignedPOs.length})
          </button>
          <button
            onClick={() => setActiveTab("archiveEdited")}
            className={`px-4 py-2 rounded-lg font-medium text-sm ${
              activeTab === "archiveEdited"
                ? "bg-indigo-600 text-white"
                : "bg-white text-slate-700 border"
            }`}
          >
            Archive Edited POs ({archiveEditedPOs.length})
          </button>
          <button
            onClick={() => setActiveTab("all")}
            className={`px-4 py-2 rounded-lg font-medium text-sm ${
              activeTab === "all"
                ? "bg-indigo-600 text-white"
                : "bg-white text-slate-700 border"
            }`}
          >
            All My Assigned POs ({myHistoryPOs.length})
          </button>
          <button
            onClick={() => setActiveTab("archive")}
            className={`px-4 py-2 rounded-lg font-medium text-sm ${
              activeTab === "archive"
                ? "bg-indigo-600 text-white"
                : "bg-white text-slate-700 border"
            }`}
          >
            PO Archive ({archivedReqs.length})
          </button>
          <button
            onClick={() => setActiveTab("team")}
            className={`px-4 py-2 rounded-lg font-medium text-sm ${
              activeTab === "team"
                ? "bg-indigo-600 text-white"
                : "bg-white text-slate-700 border"
            }`}
          >
            Team ({admins.length + officers.length})
          </button>
          <button
            onClick={() => {
              setProfileName(user?.name || "");
              setESignaturePreview(user?.eSignature || "");
              setActiveTab("profile");
            }}
            className={`px-4 py-2 rounded-lg font-medium text-sm ${
              activeTab === "profile"
                ? "bg-indigo-600 text-white"
                : "bg-white text-slate-700 border"
            }`}
          >
            Profile
          </button>
        </div>

        {/* PENDING APPROVALS TAB */}
        {activeTab === "pending" && (
          <div className="space-y-4">
            {myAssignedPOs.length === 0 ? (
              <div className="bg-white p-8 rounded-xl border text-center text-slate-500">
                No Purchase Orders currently awaiting your approval.
              </div>
            ) : (
              myAssignedPOs.map((req) => {
                const sub = req.items.reduce(
                  (s: number, i: any) => s + i.quantity * (i.unitPrice || 0),
                  0
                );
                const total = sub + sub * ((req.tax || 0) / 100);
                return (
                  <div
                    key={req.id}
                    className="bg-white p-6 rounded-xl border shadow-sm flex flex-col md:flex-row justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-lg">{req.title}</span>
                        <span className="text-xs bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full font-semibold">
                          PENDING APPROVAL
                        </span>
                      </div>
                      <p className="text-sm text-slate-600">
                        Site: <strong>{req.site?.name}</strong>{" "}
                        {req.stage ? `(${req.stage.name})` : ""} • Engineer:{" "}
                        {req.engineer?.email}
                      </p>
                      <p className="text-sm text-slate-500">Purpose: {req.purposeOfUse}</p>
                      {req.adminChangeNotice && (
                        <p className="text-xs text-indigo-800 bg-indigo-50 border border-indigo-200 rounded px-2.5 py-1 font-medium inline-block">
                          🔔 {req.adminChangeNotice}
                        </p>
                      )}
                      <p className="text-sm font-semibold text-emerald-700 pt-1">
                        Total (incl. {req.tax}% tax): {formatNGN(total)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 self-start md:self-center">
                      <button
                        onClick={() => openEditModal(req)}
                        className="bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-medium"
                      >
                        Edit PO
                      </button>
                      <button
                        onClick={() => handleDecision(req.id, "APPROVED")}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => openRejectModal(req)}
                        className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ARCHIVE EDITED POS TAB */}
        {activeTab === "archiveEdited" && (
          <div className="space-y-4">
            {archiveEditedPOs.length === 0 ? (
              <div className="bg-white p-8 rounded-xl border text-center text-slate-500">
                No archive-edited Purchase Orders awaiting your review.
              </div>
            ) : (
              archiveEditedPOs.map((req) => {
                const sub = req.items.reduce(
                  (s: number, i: any) => s + i.quantity * (i.unitPrice || 0),
                  0
                );
                const total = sub + sub * ((req.tax || 0) / 100);
                return (
                  <div
                    key={req.id}
                    className="bg-white p-6 rounded-xl border border-indigo-200 shadow-sm flex flex-col md:flex-row justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-lg">{req.title}</span>
                        <span className="text-xs bg-indigo-100 text-indigo-800 px-2.5 py-0.5 rounded-full font-semibold">
                          ARCHIVE EDITED • {req.status}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600">
                        Site: <strong>{req.site?.name}</strong>{" "}
                        {req.stage ? `(${req.stage.name})` : ""} • Engineer:{" "}
                        {req.engineer?.name || req.engineer?.email}
                      </p>
                      <p className="text-sm text-slate-500">Purpose: {req.purposeOfUse}</p>
                      {req.adminChangeNotice && (
                        <p className="text-xs text-indigo-800 bg-indigo-50 border border-indigo-200 rounded px-2.5 py-1 font-medium inline-block">
                          🔔 {req.adminChangeNotice}
                        </p>
                      )}
                      <p className="text-sm font-semibold text-emerald-700 pt-1">
                        Total (incl. {req.tax}% tax): {formatNGN(total)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 self-start md:self-center">
                      <button
                        onClick={() => openEditModal(req)}
                        className="bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-medium"
                      >
                        Edit PO
                      </button>
                      <button
                        onClick={() => handleDecision(req.id, "APPROVED")}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => openRejectModal(req)}
                        className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ALL MY ASSIGNED POS TAB */}
        {activeTab === "all" && (
          <div className="space-y-4">
            {myHistoryPOs.map((req) => (
              <div key={req.id} className="bg-white p-5 rounded-xl border shadow-sm space-y-2">
                <div className="flex justify-between items-center">
                  <h3 className="font-bold text-base">{req.title}</h3>
                  <div className="flex gap-2">
                    <span className="text-xs px-2.5 py-1 rounded bg-slate-100 font-semibold">
                      Status: {req.status}
                    </span>
                    {req.isReceived && (
                      <span className="text-xs px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 font-semibold">
                        ✓ Received by Engineer
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-sm text-slate-600">
                  Site: {req.site?.name} • Engineer: {req.engineer?.email}
                </p>
                {req.rejectionReason && (
                  <div className="bg-red-50 border border-red-200 text-red-800 p-3 rounded text-sm">
                    <strong>Rejection Reason:</strong> {req.rejectionReason}
                  </div>
                )}
                {req.issueReport && (
                  <div className="bg-red-50 border border-red-200 text-red-800 p-3 rounded text-sm">
                    <strong>Delivery Issue Reported by Engineer:</strong> {req.issueReport}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ARCHIVE TAB */}
        {activeTab === "archive" && (
          <div className="space-y-4">
            {archivedReqs.length === 0 ? (
              <div className="bg-white p-8 rounded-xl border text-center text-slate-500">
                No archived Purchase Orders yet.
              </div>
            ) : (
              archivedReqs.map((req) => (
                <div
                  key={req.id}
                  className="bg-white p-5 rounded-xl border shadow-sm flex justify-between items-center"
                >
                  <div>
                    <h3 className="font-bold">{req.title}</h3>
                    <p className="text-sm text-slate-600">
                      Site: {req.site?.name} • Received:{" "}
                      {req.receivedByEngineerAt
                        ? new Date(req.receivedByEngineerAt).toLocaleDateString()
                        : "Yes"}
                    </p>
                  </div>
                  <button
                    onClick={() => handleUnarchive(req.id)}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
                  >
                    Retrieve & Edit
                  </button>
                </div>
              ))
            )}
          </div>
        )}
        {activeTab === "team" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Add Second Admin */}
              <div className="bg-white p-6 rounded-xl border shadow-sm">
                <h3 className="font-bold text-slate-900">Add Second Higher Admin ({admins.length}/2)</h3>
                <p className="text-xs text-slate-500 mb-4">
                  A second approver who can also review and approve POs. Assign a temporary password; they must change it on first login.
                </p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const fd = new FormData(form);
                    try {
                      await api.post("/procurement/admins", {
                        email: String(fd.get("email")).trim(),
                        password: String(fd.get("password")),
                      });
                      alert("Admin account created with a temporary password.");
                      form.reset();
                      fetchData();
                    } catch (err: any) {
                      alert(err.message || "Failed to create admin.");
                    }
                  }}
                  className="space-y-3"
                >
                  <input name="email" type="email" required placeholder="admin2@company.com" className="w-full border rounded-lg px-4 py-2.5 text-sm" />
                  <input name="password" type="text" required minLength={6} placeholder="Temporary password" className="w-full border rounded-lg px-4 py-2.5 text-sm" />
                  <button type="submit" disabled={admins.length >= 2} className="w-full bg-indigo-600 text-white py-2.5 rounded-lg text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50">
                    Create Admin
                  </button>
                </form>
              </div>

              {/* Add Officer */}
              <div className="bg-white p-6 rounded-xl border shadow-sm">
                <h3 className="font-bold text-slate-900">Add Procurement Officer ({officers.length}/1)</h3>
                <p className="text-xs text-slate-500 mb-4">
                  The officer prices and reviews requisitions, then sends them to an admin for approval. Assign a temporary password; they must change it on first login.
                </p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const fd = new FormData(form);
                    try {
                      await api.post("/procurement/officers", {
                        email: String(fd.get("email")).trim(),
                        password: String(fd.get("password")),
                      });
                      alert("Procurement Officer account created with a temporary password.");
                      form.reset();
                      fetchData();
                    } catch (err: any) {
                      alert(err.message || "Failed to create officer.");
                    }
                  }}
                  className="space-y-3"
                >
                  <input name="email" type="email" required placeholder="officer@company.com" className="w-full border rounded-lg px-4 py-2.5 text-sm" />
                  <input name="password" type="text" required minLength={6} placeholder="Temporary password" className="w-full border rounded-lg px-4 py-2.5 text-sm" />
                  <button type="submit" disabled={officers.length >= 1} className="w-full bg-indigo-600 text-white py-2.5 rounded-lg text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50">
                    Create Officer
                  </button>
                </form>
              </div>
            </div>

            {/* Team list */}
            <div className="bg-white rounded-xl border shadow-sm">
              <ul className="divide-y">
                {[
                  ...admins.map((a) => ({ ...a, label: "Higher Admin" })),
                  ...officers.map((o) => ({ ...o, label: "Procurement Officer" })),
                ].map((m) => (
                  <li key={m.id} className="p-4 flex justify-between items-center gap-4">
                    <div>
                      <p className="font-semibold text-slate-800">
                        {m.email} {m.id === user?.id && <span className="text-xs text-slate-400">(you)</span>}
                      </p>
                      <p className="text-xs text-slate-500">
                        {m.label}
                        {m.requiresPasswordChange && (
                          <span className="ml-2 bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                            Temporary password pending change
                          </span>
                        )}
                      </p>
                    </div>
                    {m.id !== user?.id && (
                      <button
                        onClick={() => {
                          setResetTarget(m);
                          setResetPassword("");
                        }}
                        className="text-sm border px-3 py-1.5 rounded-lg hover:bg-slate-50"
                      >
                        Assign temp password
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
        {activeTab === "profile" && (
          <div className="bg-white p-6 rounded-xl border shadow-sm max-w-lg space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Your Profile</h3>
            <p className="text-xs text-slate-500">
              Your name appears on Purchase Orders you approve when printed.
            </p>
            <div className="text-sm text-slate-600">
              <strong>Email:</strong> {user?.email}
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setIsSavingProfile(true);
                try {
                  const updated = await api.patch("/auth/profile", { name: profileName });
                  useAuthStore.getState().updateUser({ name: updated.name });
                  alert("Profile name updated!");
                } catch (err: any) {
                  alert(err.message || "Failed to update profile.");
                } finally {
                  setIsSavingProfile(false);
                }
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-sm font-medium mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full border rounded-lg px-4 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={isSavingProfile}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded-lg text-sm font-semibold disabled:opacity-50"
              >
                {isSavingProfile ? "Saving..." : "Save Name"}
              </button>
            </form>

            <div className="pt-4 border-t space-y-3">
              <h4 className="font-bold text-slate-900 text-sm">E-Signature</h4>
              <p className="text-xs text-slate-500">
                Upload a PNG image of your signature once. It will automatically appear on every PO you approve before printing.
              </p>

              {(eSignaturePreview || user?.eSignature) && (
                <div className="border rounded-lg p-3 bg-slate-50 flex items-center justify-between gap-3">
                  <img
                    src={eSignaturePreview || user?.eSignature || ""}
                    alt="E-Signature Preview"
                    className="h-14 object-contain"
                  />
                  <button
                    type="button"
                    disabled={isSavingProfile}
                    onClick={async () => {
                      setIsSavingProfile(true);
                      try {
                        await api.patch("/auth/profile", { eSignature: null });
                        setESignaturePreview("");
                        useAuthStore.getState().updateUser({ eSignature: null });
                        alert("E-Signature removed.");
                      } catch {
                        alert("Failed to remove signature.");
                      } finally {
                        setIsSavingProfile(false);
                      }
                    }}
                    className="text-xs text-red-600 hover:underline font-semibold"
                  >
                    Remove
                  </button>
                </div>
              )}

              <input
                type="file"
                accept=".png,image/png"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.type !== "image/png" && !file.name.toLowerCase().endsWith(".png")) {
                    alert("Please upload a PNG (.png) image file.");
                    e.target.value = "";
                    return;
                  }
                  if (file.size > 2 * 1024 * 1024) {
                    alert("Please choose a PNG image smaller than 2 MB.");
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === "string") {
                      setESignaturePreview(reader.result);
                    }
                  };
                  reader.readAsDataURL(file);
                }}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
              />

              <button
                type="button"
                disabled={isSavingProfile || !eSignaturePreview}
                onClick={async () => {
                  setIsSavingProfile(true);
                  try {
                    const updated = await api.patch("/auth/profile", {
                      eSignature: eSignaturePreview,
                    });
                    useAuthStore.getState().updateUser({ eSignature: updated.eSignature });
                    alert("E-Signature saved! It will appear on approved PO prints.");
                  } catch (err: any) {
                    alert(err.message || "Failed to save e-signature.");
                  } finally {
                    setIsSavingProfile(false);
                  }
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-lg text-sm font-semibold disabled:opacity-50"
              >
                {isSavingProfile ? "Saving..." : "Save E-Signature"}
              </button>
            </div>
          </div>
        )}
      </main>

      {/* ASSIGN TEMP PASSWORD MODAL */}
      {resetTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.patch(`/procurement/team/${resetTarget.id}/temp-password`, { password: resetPassword });
                alert(`Temporary password assigned to ${resetTarget.email}.`);
                setResetTarget(null);
                fetchData();
              } catch (err: any) {
                alert(err.message || "Failed to assign password.");
              }
            }}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-bold">Assign temporary password</h3>
            <p className="text-sm text-slate-600">
              {resetTarget.email} will be required to change it right after logging in.
            </p>
            <input
              type="text"
              required
              minLength={6}
              value={resetPassword}
              onChange={(e) => setResetPassword(e.target.value)}
              placeholder="Temporary password"
              className="w-full border rounded-lg px-4 py-2.5"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setResetTarget(null)} className="px-4 py-2 border rounded-lg text-sm">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold">
                Assign
              </button>
            </div>
          </form>
        </div>
      )}

      {/* REVIEW & EDIT PO MODAL */}
      {editingReq && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-4xl w-full p-6 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex justify-between items-center border-b pb-3">
              <h2 className="text-xl font-bold">Admin Review & Edit: {editingReq.title}</h2>
              <button
                onClick={() => setEditingReq(null)}
                className="text-slate-500 hover:text-black text-xl font-bold"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                  PO Title
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                  Purpose of Use
                </label>
                <input
                  type="text"
                  value={editPurpose}
                  onChange={(e) => setEditPurpose(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                  Supplier
                </label>
                <select
                  value={editSupplierId}
                  onChange={(e) => setEditSupplierId(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                >
                  <option value="">-- Select Supplier --</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                  VAT / Tax Rate (%)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={editTax}
                  onChange={(e) => setEditTax(parseFloat(e.target.value) || 0)}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <h4 className="font-semibold text-sm">Line Items (NGN ₦)</h4>
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="text-xs bg-slate-200 hover:bg-slate-300 px-3 py-1.5 rounded font-semibold"
                >
                  + Add Material
                </button>
              </div>

              {editItems.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2.5 rounded border">
                  <select
                    value={item.categoryId}
                    onChange={(e) => handleItemChange(idx, "categoryId", e.target.value)}
                    className="col-span-3 border rounded px-2 py-1.5 text-xs bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) => handleItemChange(idx, "description", e.target.value)}
                    placeholder="Material name"
                    className="col-span-3 border rounded px-2 py-1.5 text-xs bg-white"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={item.quantity}
                    onChange={(e) => handleItemChange(idx, "quantity", e.target.value)}
                    className="col-span-2 border rounded px-2 py-1.5 text-xs bg-white"
                  />
                  <input
                    type="text"
                    value={item.unit}
                    onChange={(e) => handleItemChange(idx, "unit", e.target.value)}
                    className="col-span-1 border rounded px-2 py-1.5 text-xs bg-white"
                  />
                  <input
                    type="number"
                    step="0.01"
                    value={item.unitPrice}
                    onChange={(e) => handleItemChange(idx, "unitPrice", e.target.value)}
                    placeholder="₦ Unit Price"
                    className="col-span-2 border rounded px-2 py-1.5 text-xs bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(idx)}
                    className="col-span-1 text-red-600 font-bold text-sm text-center"
                  >
                    ✕
                  </button>
                  {(item.receivedQuantity > 0 || editingReq.status === "PARTLY_RECEIVED") && (
                    <div className="col-span-12 text-[11px] text-teal-800 bg-teal-50 border border-teal-200 rounded px-2 py-1 mt-1">
                      Engineer Received: <strong>{item.receivedQuantity || 0} / {item.quantity} {item.unit}</strong>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="bg-slate-50 p-4 rounded-lg border text-right space-y-1 text-sm">
              <p>Subtotal: {formatNGN(editSubtotal)}</p>
              <p>Tax ({editTax}%): {formatNGN(editTaxAmount)}</p>
              <p className="text-lg font-bold text-slate-900">
                Grand Total: {formatNGN(editGrandTotal)}
              </p>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                disabled={isProcessing}
                onClick={handleSaveChanges}
                className="bg-slate-700 hover:bg-slate-800 text-white px-4 py-2 rounded-lg text-sm font-medium"
              >
                Save Edits Only
              </button>
              <button
                disabled={isProcessing}
                onClick={() => openRejectModal(editingReq)}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
              >
                Reject PO
              </button>
              <button
                disabled={isProcessing}
                onClick={() => handleDecision(editingReq.id, "APPROVED")}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-lg text-sm font-semibold"
              >
                Save & Approve PO
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REJECT WITH OPTIONAL REASON MODAL */}
      {rejectingReq && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-[60]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleDecision(rejectingReq.id, "REJECTED", rejectionReason);
            }}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="text-lg font-bold text-slate-900">Reject Purchase Order</h3>
              <button
                type="button"
                onClick={() => setRejectingReq(null)}
                className="text-slate-400 hover:text-black font-bold"
              >
                ✕
              </button>
            </div>
            <p className="text-sm text-slate-600">
              You are rejecting <strong>{rejectingReq.title}</strong>.
            </p>
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
                Reason for Rejection (Optional)
              </label>
              <textarea
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Write a reason for the Officer and Engineer (optional)..."
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRejectingReq(null)}
                className="px-4 py-2 border rounded-lg text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isProcessing}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50"
              >
                {isProcessing ? "Rejecting..." : "Confirm Reject"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FORCED PASSWORD RESET MODAL */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-8 text-center space-y-4 shadow-xl">
            <h2 className="text-2xl font-bold">Secure Your Admin Account</h2>
            <p className="text-sm text-slate-600">
              Please replace your temporary password with a private password to continue.
            </p>
            <form onSubmit={handlePasswordUpdate} className="space-y-4 text-left">
              <div>
                <label className="block text-sm font-medium mb-1">New Password</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full border rounded-lg px-4 py-2.5"
                />
              </div>
              <button
                type="submit"
                disabled={isUpdatingPassword}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 rounded-lg font-semibold"
              >
                {isUpdatingPassword ? "Saving..." : "Save New Password"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}