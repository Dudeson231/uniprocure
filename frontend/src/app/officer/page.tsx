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

export default function OfficerDashboard() {
  const router = useRouter();
  const { user, token, logout } = useAuthStore();
  const [mounted, setMounted] = useState(false);

  // Core Data States
  const [sites, setSites] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [engineers, setEngineers] = useState<any[]>([]);
  const [admins, setAdmins] = useState<any[]>([]);
  const [requisitions, setRequisitions] = useState<any[]>([]);
  const [archivedReqs, setArchivedReqs] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState("overview");
  const [profileName, setProfileName] = useState(user?.name || "");
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [siteFilter, setSiteFilter] = useState("");

  // PO Archive 4 Filters (Site, Category, Date, Supplier)
  const [archiveSiteFilter, setArchiveSiteFilter] = useState("");
  const [archiveCategoryFilter, setArchiveCategoryFilter] = useState("");
  const [archiveDateMode, setArchiveDateMode] = useState<"all" | "weekly" | "monthly" | "custom">("all");
  const [archiveDateFrom, setArchiveDateFrom] = useState("");
  const [archiveDateTo, setArchiveDateTo] = useState("");
  const [archiveSupplierFilter, setArchiveSupplierFilter] = useState("");

  // Completed Sites Archive & Site Editing
  const [archivedSites, setArchivedSites] = useState<any[]>([]);
  const [viewingArchivedSite, setViewingArchivedSite] = useState<any>(null);
  const [editingSite, setEditingSite] = useState<any>(null);
  const [editSiteName, setEditSiteName] = useState("");

  // Site, Stage & Limit Form States
  const [newSiteName, setNewSiteName] = useState("");
  const [newSiteUsesStages, setNewSiteUsesStages] = useState(false);
  const [isSubmittingSite, setIsSubmittingSite] = useState(false);
  const [stageSiteId, setStageSiteId] = useState("");
  const [newStageName, setNewStageName] = useState("");
  const [limitStageId, setLimitStageId] = useState("");
  const [limitCategoryId, setLimitCategoryId] = useState("");
  const [limitMaxQty, setLimitMaxQty] = useState("");
  const [limitUnit, setLimitUnit] = useState("tons");

  // Category & Supplier States
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDescription, setNewCategoryDescription] = useState("");
  const [isSubmittingCategory, setIsSubmittingCategory] = useState(false);
  const [newSupplierName, setNewSupplierName] = useState("");
  const [newSupplierContact, setNewSupplierContact] = useState("");
  const [isSubmittingSupplier, setIsSubmittingSupplier] = useState(false);

  // Engineer Assignment States
  const [selectedEngineerId, setSelectedEngineerId] = useState("");
  const [selectedSiteId, setSelectedSiteId] = useState("");
  const [isAssigning, setIsAssigning] = useState(false);

  // Review, Edit & Pricing Modal State
  const [reviewingReq, setReviewingReq] = useState<any>(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState("");
  const [editItems, setEditItems] = useState<any[]>([]);
  const [taxRate, setTaxRate] = useState<number>(0);
  const [isSavingReview, setIsSavingReview] = useState(false);

  // Send to Admin Modal State
  const [dispatchingReq, setDispatchingReq] = useState<any>(null);
  const [chosenAdminId, setChosenAdminId] = useState("");
  const [isDispatching, setIsDispatching] = useState(false);

  // Printable PO Modal State
  const [printableReq, setPrintableReq] = useState<any>(null);

  // Admin-edited PO popup alerts
  const [adminEditedAlerts, setAdminEditedAlerts] = useState<any[]>([]);

  // Delete PO with reason state
  const [deletedPOs, setDeletedPOs] = useState<any[]>([]);
  const [deletingReq, setDeletingReq] = useState<any>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [isDeletingPO, setIsDeletingPO] = useState(false);

  // Forced password change (temporary password)
  const [newPassword, setNewPassword] = useState("");
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const showPasswordModal = mounted && !!user?.requiresPasswordChange;

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      alert("Password must be at least 6 characters.");
      return;
    }
    setIsUpdatingPassword(true);
    try {
      await api.patch("/auth/change-password", { newPassword });
      useAuthStore.getState().updateUser({ requiresPasswordChange: false });
      setNewPassword("");
      alert("Password updated! Welcome to your dashboard.");
    } catch {
      alert("Failed to update password. Please try again.");
    } finally {
      setIsUpdatingPassword(false);
    }
  };
  useEffect(() => {
    setMounted(true);
    if (!token) {
      router.push("/login");
    }
  }, [token, router]);

  const handleLogout = () => {
    router.replace("/");
    setTimeout(() => {
      logout();
    }, 50);
  };

  const fetchData = async () => {
    if (!token) return;
    try {
      const [
        sitesData,
        categoriesData,
        suppliersData,
        engineersData,
        adminsData,
        reqsData,
        archiveData,
        deletedData,
        archivedSitesData,
      ] = await Promise.all([
        api.get("/procurement/sites"),
        api.get("/procurement/categories"),
        api.get("/procurement/suppliers"),
        api.get("/procurement/engineers"),
        api.get("/procurement/admins"),
        api.get("/procurement/requisitions?isArchived=false"),
        api.get("/procurement/archive"),
        api.get("/procurement/deleted-notices"),
        api.get("/procurement/sites/archived"),
      ]);

      setSites(sitesData);
      setCategories(categoriesData);
      setSuppliers(suppliersData);
      setEngineers(engineersData);
      setAdmins(adminsData);
      setRequisitions(reqsData);
      setArchivedReqs(archiveData);
      setDeletedPOs(deletedData || []);
      setArchivedSites(archivedSitesData || []);
      const editedByAdmin = (reqsData || []).filter((r: any) => Boolean(r.officerChangeNotice));
      setAdminEditedAlerts(editedByAdmin);
    } catch (error) {
      console.error("Failed to fetch dashboard data", error);
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  // --- SITE, STAGE & LIMIT HANDLERS ---
  const handleCreateSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSiteName.trim()) return;
    setIsSubmittingSite(true);
    try {
      await api.post("/procurement/sites", {
        name: newSiteName,
        usesStages: newSiteUsesStages,
      });
      setNewSiteName("");
      setNewSiteUsesStages(false);
      fetchData();
    } catch {
      alert("Failed to create site.");
    } finally {
      setIsSubmittingSite(false);
    }
  };

  const handleCreateStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stageSiteId || !newStageName.trim()) return;
    try {
      await api.post(`/procurement/sites/${stageSiteId}/stages`, { name: newStageName });
      alert("Stage added to site!");
      setNewStageName("");
      fetchData();
    } catch {
      alert("Failed to add stage.");
    }
  };

  const handleSetStageLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!limitStageId || !limitCategoryId || !limitMaxQty) return;
    try {
      await api.post(`/procurement/stages/${limitStageId}/limits`, {
        categoryId: limitCategoryId,
        maxQuantity: Number(limitMaxQty),
        unit: limitUnit,
      });
      alert("Stage material limit saved!");
      setLimitMaxQty("");
      fetchData();
    } catch {
      alert("Failed to save stage limit.");
    }
  };

  // --- CATEGORY, SUPPLIER & ENGINEER HANDLERS ---
  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setIsSubmittingCategory(true);
    try {
      const newCat = await api.post("/procurement/categories", {
        name: newCategoryName,
        description: newCategoryDescription,
      });
      setCategories([...categories, newCat]);
      setNewCategoryName("");
      setNewCategoryDescription("");
    } catch {
      alert("Failed to create category.");
    } finally {
      setIsSubmittingCategory(false);
    }
  };

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSupplierName.trim()) return;
    setIsSubmittingSupplier(true);
    try {
      const newSup = await api.post("/procurement/suppliers", {
        name: newSupplierName,
        contactInfo: newSupplierContact,
      });
      setSuppliers([...suppliers, newSup]);
      setNewSupplierName("");
      setNewSupplierContact("");
    } catch {
      alert("Failed to create supplier.");
    } finally {
      setIsSubmittingSupplier(false);
    }
  };

  const handleAssignEngineer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEngineerId || !selectedSiteId) {
      alert("Please select both an engineer and a site.");
      return;
    }
    setIsAssigning(true);
    try {
      await api.post("/procurement/sites/assign", {
        userId: selectedEngineerId,
        siteId: selectedSiteId,
      });
      alert("Engineer assigned successfully!");
      fetchData();
      setSelectedEngineerId("");
      setSelectedSiteId("");
    } catch {
      alert("Failed to assign engineer.");
    } finally {
      setIsAssigning(false);
    }
  };

  // --- REQUISITION REVIEW, ITEM EDITING & PRICING (NGN) ---
  const handleOpenReviewModal = (req: any) => {
    setReviewingReq(req);
    setSelectedSupplierId(req.supplierId || "");
    setTaxRate(req.tax || 0);
    setEditItems(
      (req.items || []).map((item: any) => ({
        description: item.description,
        quantity: item.quantity,
        receivedQuantity: item.receivedQuantity || 0,
        unit: item.unit,
        categoryId: item.categoryId,
        unitPrice: item.unitPrice || 0,
      }))
    );
  };

  const handleAddReviewItem = () => {
    setEditItems([
      ...editItems,
      {
        description: "",
        quantity: 1,
        receivedQuantity: 0,
        unit: "tons",
        categoryId: categories[0]?.id || "",
        unitPrice: 0,
      },
    ]);
  };

  const handleRemoveReviewItem = (index: number) => {
    if (editItems.length <= 1) return;
    setEditItems(editItems.filter((_, i) => i !== index));
  };

  const handleReviewItemChange = (index: number, field: string, value: any) => {
    const updated = [...editItems];
    updated[index] = { ...updated[index], [field]: value };
    setEditItems(updated);
  };

  const handleSaveReview = async (thenSelectAdmin = false) => {
    if (!reviewingReq) return;
    setIsSavingReview(true);

    const payload = {
      supplierId: selectedSupplierId || undefined,
      tax: Number(taxRate),
      items: editItems.map((item) => ({
        description: item.description,
        quantity: Number(item.quantity),
        receivedQuantity: Number(item.receivedQuantity || 0),
        unit: item.unit,
        categoryId: item.categoryId,
        unitPrice: Number(item.unitPrice || 0),
      })),
    };

    try {
      const updated = await api.patch(`/procurement/requisitions/${reviewingReq.id}/review`, payload);
      setReviewingReq(updated);
      fetchData();
      if (thenSelectAdmin) {
        openDispatchModal(updated);
      } else {
        alert("PO items, quantities, and NGN pricing saved!");
      }
    } catch (error: any) {
      alert(error.message || "Failed to save PO changes.");
    } finally {
      setIsSavingReview(false);
    }
  };

  // --- SEND TO ADMIN FOR APPROVAL ---
  const openDispatchModal = (req: any) => {
    setDispatchingReq(req);
    setChosenAdminId(admins.length === 1 ? admins[0].id : "");
  };

  const handleSendToAdmin = async () => {
    if (!dispatchingReq || !chosenAdminId) {
      alert("Please select an Admin to send this PO to.");
      return;
    }
    setIsDispatching(true);
    try {
      await api.patch(`/procurement/requisitions/${dispatchingReq.id}/send-approval`, {
        adminId: chosenAdminId,
      });
      alert("PO dispatched to selected Admin for approval!");
      setDispatchingReq(null);
      setReviewingReq(null);
      fetchData();
    } catch (err: any) {
      alert(err.message || "Failed to send PO to Admin.");
    } finally {
      setIsDispatching(false);
    }
  };

  const handleUpdateStatus = async (reqId: string, newStatus: string) => {
    try {
      await api.patch(`/procurement/requisitions/${reqId}/status`, { status: newStatus });
      fetchData();
      if (reviewingReq?.id === reqId) {
        setReviewingReq((prev: any) => (prev ? { ...prev, status: newStatus } : null));
      }
      alert(`Success: Order status updated to ${newStatus}`);
    } catch (err: any) {
      alert(err.message || "Failed to update requisition status.");
    }
  };

  const handleUnarchive = async (reqId: string) => {
    try {
      await api.patch(`/procurement/requisitions/${reqId}/unarchive`, {});
      alert("PO retrieved from archive to active requisitions!");
      fetchData();
    } catch {
      alert("Failed to retrieve PO from archive.");
    }
  };

  // Pricing Calculations (NGN)
  const subtotal = editItems.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0),
    0
  );
  const taxAmount = subtotal * (taxRate / 100);
  const grandTotal = subtotal + taxAmount;

  // Filter Requisitions
  const filteredRequisitions = requisitions.filter((req) => {
    const matchesStatus = statusFilter === "ALL" || req.status === statusFilter;
    const matchesSite = !siteFilter || req.siteId === siteFilter;
    return matchesStatus && matchesSite;
  });

  const allStages = sites.flatMap((s) =>
    (s.stages || []).map((st: any) => ({ ...st, siteName: s.name }))
  );

  if (!mounted || !token) return null;

  return (
    <div className="min-h-screen bg-gray-100 flex print:block print:bg-white">
      {/* Sidebar (Hidden on Print) */}
      <aside className="w-64 bg-slate-900 text-white flex flex-col print:hidden">
        <div className="p-6 border-b border-slate-700">
          <h2 className="text-2xl font-bold text-blue-400">UniProcure</h2>
          <p className="text-xs text-slate-400 mt-1">Procurement Command Center</p>
        </div>
        <nav className="flex-1 p-4 space-y-2">
          {[
            { id: "overview", label: "Overview" },
            { id: "requisitions", label: `Requisitions (${requisitions.length})` },
            { id: "archive", label: `PO Archive (${archivedReqs.length})` },
            { id: "sites", label: "Sites & Stage Limits" },
            { id: "siteArchive", label: `Completed Sites (${archivedSites.length})` },
            { id: "categories", label: "Categories" },
            { id: "suppliers", label: "Suppliers" },
            { id: "engineers", label: "Engineers" },
            { id: "admins", label: `Higher Admins (${admins.length}/2)` },
            { id: "profile", label: "Profile" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                if (tab.id === "profile") setProfileName(user?.name || "");
                setActiveTab(tab.id);
              }}
              className={`w-full text-left px-4 py-2 rounded transition-colors text-sm ${
                activeTab === tab.id ? "bg-blue-600 font-semibold" : "hover:bg-slate-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-slate-700">
          <div className="p-4 border-t border-slate-700">
          <button
            onClick={handleLogout}
            className="w-full bg-red-600 hover:bg-red-700 px-4 py-2 rounded text-sm transition-colors"
          >
            Sign Out
          </button>
        </div>
        </div>
      </aside>

      {/* Main Area */}
      <main className={`flex-1 p-8 text-black ${printableReq ? "print:hidden" : "print:p-0"}`}>
        <header className="flex justify-between items-center mb-8 print:hidden">
          <h1 className="text-3xl font-bold capitalize">{activeTab.replace("-", " ")}</h1>
          <div className="bg-white px-4 py-2 rounded-full shadow text-sm font-medium">
            Officer: {user?.email}
          </div>
        </header>

        <div className="bg-white rounded-xl shadow-sm border p-6 min-h-[500px] print:shadow-none print:border-none">
          {/* OVERVIEW TAB */}
          {activeTab === "overview" && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="bg-blue-50 p-6 rounded-lg border border-blue-100">
                <h3 className="text-blue-900 font-semibold mb-2">Total Sites</h3>
                <p className="text-4xl font-bold text-blue-600">{sites.length}</p>
              </div>
              <div className="bg-amber-50 p-6 rounded-lg border border-amber-100">
                <h3 className="text-amber-900 font-semibold mb-2">Pending Review</h3>
                <p className="text-4xl font-bold text-amber-600">
                  {requisitions.filter((r) => r.status === "PENDING").length}
                </p>
              </div>
              <div className="bg-indigo-50 p-6 rounded-lg border border-indigo-100">
                <h3 className="text-indigo-900 font-semibold mb-2">Awaiting Admin</h3>
                <p className="text-4xl font-bold text-indigo-600">
                  {requisitions.filter((r) => r.status === "PENDING_ADMIN_APPROVAL").length}
                </p>
              </div>
              <div className="bg-emerald-50 p-6 rounded-lg border border-emerald-100">
                <h3 className="text-emerald-900 font-semibold mb-2">Archived POs</h3>
                <p className="text-4xl font-bold text-emerald-600">{archivedReqs.length}</p>
              </div>
            </div>
          )}

          {/* REQUISITIONS TAB */}
          {activeTab === "requisitions" && (
            <div className="space-y-6">
              {/* Filters */}
              <div className="flex flex-wrap gap-4 p-4 bg-slate-50 rounded-lg border items-center">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Status Filter</label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="border rounded px-3 py-1.5 text-sm bg-white"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="PENDING">Pending Officer Review</option>
                    <option value="PENDING_ADMIN_APPROVAL">Pending Admin Approval</option>
                    <option value="APPROVED">Admin Approved</option>
                    <option value="ON_HOLD">On Hold / Issue Reported</option>
                    <option value="ORDERED">Ordered</option>
                    <option value="RECEIVED">Received</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Filter by Site</label>
                  <select
                    value={siteFilter}
                    onChange={(e) => setSiteFilter(e.target.value)}
                    className="border rounded px-3 py-1.5 text-sm bg-white"
                  >
                    <option value="">All Construction Sites</option>
                    {sites.map((site) => (
                      <option key={site.id} value={site.id}>
                        {site.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Requisitions Table */}
              {filteredRequisitions.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 border border-dashed rounded-lg">
                  <p className="text-slate-500">No requisitions found matching the selected filters.</p>
                </div>
              ) : (
                <div className="overflow-x-auto border rounded-lg">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-100 border-b text-slate-700 font-semibold">
                      <tr>
                        <th className="p-3">PO Title</th>
                        <th className="p-3">Site / Stage</th>
                        <th className="p-3">Engineer</th>
                        <th className="p-3">Assigned Admin</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {filteredRequisitions.map((req) => (
                        <tr key={req.id} className="hover:bg-slate-50 align-middle">
                          <td className="p-3.5">
                            <p className="font-semibold text-slate-900">{req.title}</p>
                            {req.officerChangeNotice && (
                              <p className="text-xs text-indigo-700 bg-indigo-50 border border-indigo-200 rounded px-2 py-0.5 font-medium mt-1 inline-block">
                                🔔 {req.officerChangeNotice}
                              </p>
                            )}
                            {req.rejectionReason && (
                              <p className="text-xs text-red-600 font-medium mt-1">
                                ✕ Rejected: {req.rejectionReason}
                              </p>
                            )}
                            {req.issueReport && (
                              <p className="text-xs text-red-600 font-medium mt-1">
                                ⚠ Complaint: {req.issueReport}
                              </p>
                            )}
                          </td>
                          <td className="p-3.5">
                            <p className="font-medium text-slate-800">{req.site?.name}</p>
                            {req.stage && (
                              <span className="text-xs text-slate-500">{req.stage.name}</span>
                            )}
                          </td>
                          <td className="p-3.5 text-slate-600 text-xs">
                            {req.engineer?.name || req.engineer?.email}
                          </td>
                          <td className="p-3.5 text-xs text-slate-600">
                            {req.assignedAdmin?.name || req.assignedAdmin?.email || "Not assigned"}
                          </td>
                          <td className="p-3.5 whitespace-nowrap">
                            <span
                              className={`px-2.5 py-1 text-xs font-bold rounded-full inline-block ${
                                req.status === "PENDING"
                                  ? "bg-amber-100 text-amber-800"
                                  : req.status === "PENDING_ADMIN_APPROVAL"
                                  ? "bg-indigo-100 text-indigo-800"
                                  : req.status === "APPROVED"
                                  ? "bg-blue-100 text-blue-800"
                                  : req.status === "ORDERED"
                                  ? "bg-purple-100 text-purple-800"
                                  : req.status === "PARTLY_RECEIVED"
                                  ? "bg-teal-100 text-teal-800"
                                  : req.status === "RECEIVED"
                                  ? "bg-green-100 text-green-800"
                                  : req.status === "ON_HOLD"
                                  ? "bg-orange-100 text-orange-800"
                                  : "bg-red-100 text-red-800"
                              }`}
                            >
                              {req.status.replace(/_/g, " ")}
                            </span>
                          </td>
                          <td className="p-3.5">
                            <div className="flex flex-wrap justify-end gap-2 whitespace-nowrap">
                              <button
                                onClick={() => handleOpenReviewModal(req)}
                                className="bg-slate-800 hover:bg-slate-900 text-white text-xs font-medium px-3 py-1.5 rounded-md transition-colors"
                              >
                                Review &amp; Edit
                              </button>
                              {(req.status === "PENDING" || req.status === "REJECTED") && (
                                <button
                                  onClick={() => openDispatchModal(req)}
                                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium px-3 py-1.5 rounded-md transition-colors"
                                >
                                  Send for Approval
                                </button>
                              )}
                              <button
                                onClick={() => setPrintableReq(req)}
                                className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium px-3 py-1.5 rounded-md transition-colors"
                              >
                                Print PO
                              </button>
                              <button
                                onClick={() => {
                                  setDeletingReq(req);
                                  setDeleteReason("");
                                }}
                                className="bg-red-600 hover:bg-red-700 text-white text-xs font-medium px-3 py-1.5 rounded-md transition-colors"
                              >
                                Delete PO
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Deleted POs Section */}
              {deletedPOs.length > 0 && (
                <div className="pt-4 border-t space-y-3">
                  <h3 className="text-sm font-bold uppercase text-slate-600">
                    Deleted POs ({deletedPOs.length})
                  </h3>
                  <div className="space-y-2">
                    {deletedPOs.map((d) => (
                      <div
                        key={d.id}
                        className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2"
                      >
                        <div>
                          <p className="font-bold text-slate-900">{d.title}</p>
                          <p className="text-red-800 mt-0.5">
                            <strong>Reason:</strong> {d.deletionReason}
                          </p>
                        </div>
                        <span className="text-[11px] text-slate-500 shrink-0">
                          {d.site?.name} • {d.deletedByOfficerAt ? new Date(d.deletedByOfficerAt).toLocaleDateString() : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ARCHIVE TAB */}
          {activeTab === "archive" && (() => {
            const filteredArchive = archivedReqs.filter((req) => {
              if (archiveSiteFilter && req.siteId !== archiveSiteFilter) return false;
              if (
                archiveCategoryFilter &&
                !(req.items || []).some((it: any) => it.categoryId === archiveCategoryFilter)
              ) {
                return false;
              }
              if (archiveSupplierFilter && req.supplierId !== archiveSupplierFilter) return false;
              const rawDate = req.receivedByEngineerAt || req.createdAt;
              if (archiveDateMode !== "all" && rawDate) {
                const itemDate = new Date(rawDate);
                const now = new Date();
                if (archiveDateMode === "weekly") {
                  const weekAgo = new Date(now);
                  weekAgo.setDate(now.getDate() - 7);
                  weekAgo.setHours(0, 0, 0, 0);
                  if (itemDate < weekAgo) return false;
                } else if (archiveDateMode === "monthly") {
                  const monthAgo = new Date(now);
                  monthAgo.setDate(now.getDate() - 30);
                  monthAgo.setHours(0, 0, 0, 0);
                  if (itemDate < monthAgo) return false;
                } else if (archiveDateMode === "custom") {
                  const iso = itemDate.toISOString().slice(0, 10);
                  if (archiveDateFrom && iso < archiveDateFrom) return false;
                  if (archiveDateTo && iso > archiveDateTo) return false;
                }
              }
              return true;
            });

            return (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Completed Purchase Orders approved by Admin and marked as received by the Field Engineer.
              </p>

              {/* 4 Filters: Site, Category, Date (Weekly / Monthly / Custom), Supplier */}
              <div className="bg-slate-50 p-4 rounded-lg border space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <select
                    value={archiveSiteFilter}
                    onChange={(e) => setArchiveSiteFilter(e.target.value)}
                    className="border rounded px-3 py-2 text-xs bg-white"
                  >
                    <option value="">All Sites</option>
                    {sites.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                    {archivedSites.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} (Completed)
                      </option>
                    ))}
                  </select>

                  <select
                    value={archiveCategoryFilter}
                    onChange={(e) => setArchiveCategoryFilter(e.target.value)}
                    className="border rounded px-3 py-2 text-xs bg-white"
                  >
                    <option value="">All Categories</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={archiveDateMode}
                    onChange={(e) =>
                      setArchiveDateMode(e.target.value as "all" | "weekly" | "monthly" | "custom")
                    }
                    className="border rounded px-3 py-2 text-xs bg-white"
                  >
                    <option value="all">All Dates</option>
                    <option value="weekly">Weekly (Last 7 Days)</option>
                    <option value="monthly">Monthly (Last 30 Days)</option>
                    <option value="custom">Custom (From – To)</option>
                  </select>

                  <select
                    value={archiveSupplierFilter}
                    onChange={(e) => setArchiveSupplierFilter(e.target.value)}
                    className="border rounded px-3 py-2 text-xs bg-white"
                  >
                    <option value="">All Suppliers</option>
                    {suppliers.map((sup) => (
                      <option key={sup.id} value={sup.id}>
                        {sup.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      setArchiveSiteFilter("");
                      setArchiveCategoryFilter("");
                      setArchiveDateMode("all");
                      setArchiveDateFrom("");
                      setArchiveDateTo("");
                      setArchiveSupplierFilter("");
                    }}
                    className="border bg-white hover:bg-slate-100 rounded px-3 py-2 text-xs font-semibold text-slate-700"
                  >
                    Clear Filters
                  </button>
                </div>

                {archiveDateMode === "custom" && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <div className="flex items-center gap-2 text-xs">
                      <label className="font-semibold text-slate-600">From:</label>
                      <input
                        type="date"
                        value={archiveDateFrom}
                        onChange={(e) => setArchiveDateFrom(e.target.value)}
                        className="border rounded px-3 py-1.5 bg-white"
                      />
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <label className="font-semibold text-slate-600">To:</label>
                      <input
                        type="date"
                        value={archiveDateTo}
                        onChange={(e) => setArchiveDateTo(e.target.value)}
                        className="border rounded px-3 py-1.5 bg-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {filteredArchive.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 border border-dashed rounded-lg text-slate-500">
                  No archived Purchase Orders match the selected filters.
                </div>
              ) : (
                <div className="overflow-x-auto border rounded-lg">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-100 border-b text-slate-700 font-semibold">
                      <tr>
                        <th className="p-3">PO Title</th>
                        <th className="p-3">Site</th>
                        <th className="p-3">Supplier</th>
                        <th className="p-3">Engineer</th>
                        <th className="p-3">Received Date</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {filteredArchive.map((req) => (
                        <tr key={req.id}>
                          <td className="p-3 font-semibold">{req.title}</td>
                          <td className="p-3">{req.site?.name}</td>
                          <td className="p-3 text-xs text-slate-600">{req.supplier?.name || "—"}</td>
                          <td className="p-3">{req.engineer?.name || req.engineer?.email}</td>
                          <td className="p-3 text-xs text-slate-500">
                            {req.receivedByEngineerAt
                              ? new Date(req.receivedByEngineerAt).toLocaleDateString()
                              : "Confirmed"}
                          </td>
                          <td className="p-3 text-right space-x-2 whitespace-nowrap">
                            <button
                              onClick={() => setPrintableReq(req)}
                              className="bg-slate-700 text-white text-xs px-3 py-1.5 rounded"
                            >
                              View / Print
                            </button>
                            <button
                              onClick={() => handleUnarchive(req.id)}
                              className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1.5 rounded"
                            >
                              Retrieve &amp; Edit
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            );
          })()}

          {/* SITES & STAGE LIMITS TAB */}
          {activeTab === "sites" && (() => {
            const stagedSites = sites.filter((s) => s.usesStages || (s.stages && s.stages.length > 0));
            const showStageSteps = newSiteUsesStages || stagedSites.length > 0;
            return (
            <div className="space-y-8">
              {/* 1. Register Site */}
              <div className="bg-slate-50 p-6 rounded-lg border space-y-4">
                <h3 className="text-lg font-semibold">1. Register New Site</h3>
                <form onSubmit={handleCreateSite} className="space-y-4">
                  <div className="flex gap-4">
                    <input
                      type="text"
                      value={newSiteName}
                      onChange={(e) => setNewSiteName(e.target.value)}
                      placeholder="e.g., Site 1 - Skyrise Residence"
                      className="flex-1 border rounded-md px-4 py-2 bg-white"
                      disabled={isSubmittingSite}
                    />
                    <button
                      type="submit"
                      disabled={isSubmittingSite}
                      className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 font-medium"
                    >
                      Add Site
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <span className="text-sm font-medium text-slate-700">
                      Does this site use stages for materials?
                    </span>
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-sm cursor-pointer">
                        <input
                          type="radio"
                          name="usesStages"
                          checked={!newSiteUsesStages}
                          onChange={() => setNewSiteUsesStages(false)}
                        />
                        No
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-sm cursor-pointer">
                        <input
                          type="radio"
                          name="usesStages"
                          checked={newSiteUsesStages}
                          onChange={() => setNewSiteUsesStages(true)}
                        />
                        Yes
                      </label>
                    </div>
                  </div>
                </form>
              </div>

              {/* 2. Add Stage to Site (only shown when stages are used) */}
              {showStageSteps && (
              <div className="bg-slate-50 p-6 rounded-lg border">
                <h3 className="text-lg font-semibold mb-4">2. Add Construction Stage to Site</h3>
                <form onSubmit={handleCreateStage} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <select
                    value={stageSiteId}
                    onChange={(e) => setStageSiteId(e.target.value)}
                    className="border rounded-md px-4 py-2 bg-white"
                  >
                    <option value="">-- Select Site --</option>
                    {stagedSites.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newStageName}
                    onChange={(e) => setNewStageName(e.target.value)}
                    placeholder="e.g., Stage 1 - Substructure"
                    className="border rounded-md px-4 py-2 bg-white"
                  />
                  <button
                    type="submit"
                    className="bg-indigo-600 text-white px-6 py-2 rounded-md hover:bg-indigo-700 font-medium"
                  >
                    Add Stage
                  </button>
                </form>
              </div>
              )}

              {/* 3. Set Stage Material Quota (only shown when stages are used) */}
              {showStageSteps && (
              <div className="bg-slate-50 p-6 rounded-lg border">
                <h3 className="text-lg font-semibold mb-4">
                  3. Set Stage Material Quota (Quantity Watchdog)
                </h3>
                <form onSubmit={handleSetStageLimit} className="grid grid-cols-1 md:grid-cols-5 gap-3">
                  <select
                    value={limitStageId}
                    onChange={(e) => setLimitStageId(e.target.value)}
                    className="border rounded-md px-3 py-2 bg-white text-sm"
                  >
                    <option value="">-- Select Site Stage --</option>
                    {allStages.map((st: any) => (
                      <option key={st.id} value={st.id}>
                        {st.siteName} → {st.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={limitCategoryId}
                    onChange={(e) => setLimitCategoryId(e.target.value)}
                    className="border rounded-md px-3 py-2 bg-white text-sm"
                  >
                    <option value="">-- Material Category --</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    value={limitMaxQty}
                    onChange={(e) => setLimitMaxQty(e.target.value)}
                    placeholder="Max Qty (e.g. 1)"
                    className="border rounded-md px-3 py-2 bg-white text-sm"
                  />
                  <input
                    type="text"
                    value={limitUnit}
                    onChange={(e) => setLimitUnit(e.target.value)}
                    placeholder="Unit (e.g. tons)"
                    className="border rounded-md px-3 py-2 bg-white text-sm"
                  />
                  <button
                    type="submit"
                    className="bg-emerald-600 text-white px-4 py-2 rounded-md hover:bg-emerald-700 font-medium text-sm"
                  >
                    Save Quota
                  </button>
                </form>
              </div>
              )}

              {/* Active Sites & Stages Overview */}
              <div>
                <h3 className="text-lg font-semibold mb-4">Active Sites & Stage Quotas</h3>
                <div className="space-y-4">
                  {sites.map((site) => (
                    <div key={site.id} className="p-4 border rounded-lg space-y-2">
                      <div className="flex flex-wrap justify-between items-center gap-3">
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-slate-900">{site.name}</p>
                          {site.isOrdersStopped && (
                            <span className="text-xs bg-red-100 text-red-800 px-2.5 py-0.5 rounded-full font-semibold">
                              ⛔ PO Orders Stopped
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {site.usesStages || (site.stages && site.stages.length > 0) ? (
                            <span className="text-xs bg-blue-100 text-blue-800 px-3 py-1 rounded-full font-medium">
                              {site.stages?.length || 0} Stages
                            </span>
                          ) : (
                            <>
                              <span className="text-xs bg-slate-100 text-slate-600 px-3 py-1 rounded-full font-medium">
                                No stages
                              </span>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await api.patch(`/procurement/sites/${site.id}`, { usesStages: true });
                                    fetchData();
                                  } catch {
                                    alert("Failed to enable stages.");
                                  }
                                }}
                                className="text-xs text-blue-600 hover:underline font-medium"
                              >
                                Enable stages
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await api.patch(`/procurement/sites/${site.id}/stop-orders`, {
                                  stopped: !site.isOrdersStopped,
                                });
                                alert(
                                  !site.isOrdersStopped
                                    ? `PO orders stopped for ${site.name}. Engineer and Higher Admin have been notified.`
                                    : `PO orders resumed for ${site.name}.`
                                );
                                fetchData();
                              } catch {
                                alert("Failed to update site order status.");
                              }
                            }}
                            className={`text-xs px-3 py-1 rounded font-semibold ${
                              site.isOrdersStopped
                                ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                                : "bg-orange-600 hover:bg-orange-700 text-white"
                            }`}
                          >
                            {site.isOrdersStopped ? "Resume PO Orders" : "Stop PO Orders"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSite(site);
                              setEditSiteName(site.name);
                            }}
                            className="text-xs bg-slate-700 hover:bg-slate-800 text-white px-3 py-1 rounded font-semibold"
                          >
                            Edit Site
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (
                                !confirm(
                                  `Mark "${site.name}" as completed and move to Completed Sites Archive? Engineers will lose access to it.`
                                )
                              ) {
                                return;
                              }
                              try {
                                await api.patch(`/procurement/sites/${site.id}/complete-archive`, {});
                                alert(`"${site.name}" marked as completed and archived.`);
                                fetchData();
                              } catch {
                                alert("Failed to archive site.");
                              }
                            }}
                            className="text-xs bg-slate-900 hover:bg-black text-white px-3 py-1 rounded font-semibold"
                          >
                            Complete &amp; Archive
                          </button>
                        </div>
                      </div>
                      {site.stages?.length > 0 && (
                        <div className="pl-4 border-l-2 border-slate-200 space-y-2 mt-2">
                          {site.stages.map((st: any) => (
                            <div key={st.id} className="text-sm">
                              <p className="font-semibold text-slate-700">{st.name}</p>
                              <div className="flex flex-wrap gap-2 mt-1">
                                {st.limits?.length > 0 ? (
                                  st.limits.map((lim: any) => (
                                    <span
                                      key={lim.id}
                                      className="text-xs bg-amber-50 border border-amber-200 text-amber-900 px-2.5 py-0.5 rounded"
                                    >
                                      {lim.category?.name}: Max {lim.maxQuantity} {lim.unit}
                                    </span>
                                  ))
                                ) : (
                                  <span className="text-xs text-slate-400">No limits set</span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            );
          })()}

          {/* COMPLETED SITES ARCHIVE TAB */}
          {activeTab === "siteArchive" && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Completed construction sites. Engineers no longer have access to these sites. You can view all POs for a completed site (read-only) or retrieve the site to make edits.
              </p>
              {archivedSites.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 border border-dashed rounded-lg text-slate-500">
                  No completed sites archived yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {archivedSites.map((site) => (
                    <div
                      key={site.id}
                      className="p-4 border rounded-lg bg-slate-50 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{site.name}</p>
                        <p className="text-xs text-slate-500">
                          {site.requisitions?.length || 0} PO(s) recorded
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setViewingArchivedSite(site)}
                          className="bg-slate-800 hover:bg-slate-900 text-white text-xs px-3 py-1.5 rounded font-semibold"
                        >
                          View POs (Read-Only)
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await api.patch(`/procurement/sites/${site.id}/unarchive`, {});
                              alert(
                                `"${site.name}" retrieved to active sites! Higher Admin has been notified.`
                              );
                              fetchData();
                            } catch {
                              alert("Failed to retrieve site.");
                            }
                          }}
                          className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1.5 rounded font-semibold"
                        >
                          Retrieve Site for Edits
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* CATEGORIES TAB */}
          {activeTab === "categories" && (
            <div className="space-y-8">
              <div className="bg-slate-50 p-6 rounded-lg border">
                <h3 className="text-lg font-semibold mb-4">Add Material Category</h3>
                <form onSubmit={handleCreateCategory} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <input
                    type="text"
                    required
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Material Category (e.g., Block, Cement)"
                    className="border rounded-md px-4 py-2 bg-white"
                    disabled={isSubmittingCategory}
                  />
                  <input
                    type="text"
                    value={newCategoryDescription}
                    onChange={(e) => setNewCategoryDescription(e.target.value)}
                    placeholder="Material description (shown to Engineers)"
                    className="border rounded-md px-4 py-2 bg-white"
                    disabled={isSubmittingCategory}
                  />
                  <button
                    type="submit"
                    disabled={isSubmittingCategory}
                    className="bg-green-600 text-white px-6 py-2 rounded-md hover:bg-green-700 font-medium"
                  >
                    Add Category
                  </button>
                </form>
              </div>

              <ul className="divide-y border rounded-lg">
                {categories.map((cat) => (
                  <li key={cat.id} className="p-4 flex justify-between items-center gap-4">
                    <div>
                      <p className="font-semibold text-slate-800">{cat.name}</p>
                      {cat.description && (
                        <p className="text-sm text-slate-500 mt-0.5">{cat.description}</p>
                      )}
                    </div>
                    <span className="text-xs bg-green-100 text-green-800 px-3 py-1 rounded-full font-medium shrink-0">
                      Active
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* SUPPLIERS TAB */}
          {activeTab === "suppliers" && (
            <div className="space-y-8">
              <div className="bg-slate-50 p-6 rounded-lg border">
                <h3 className="text-lg font-semibold mb-4">Register Supplier</h3>
                <form onSubmit={handleCreateSupplier} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <input
                    type="text"
                    value={newSupplierName}
                    onChange={(e) => setNewSupplierName(e.target.value)}
                    placeholder="Supplier Name (e.g., Dangote Cement Ltd)"
                    className="border rounded-md px-4 py-2 bg-white"
                  />
                  <input
                    type="text"
                    value={newSupplierContact}
                    onChange={(e) => setNewSupplierContact(e.target.value)}
                    placeholder="Contact Info / Phone / Address"
                    className="border rounded-md px-4 py-2 bg-white"
                  />
                  <button
                    type="submit"
                    disabled={isSubmittingSupplier}
                    className="bg-purple-600 text-white px-6 py-2 rounded-md hover:bg-purple-700 font-medium"
                  >
                    Add Supplier
                  </button>
                </form>
              </div>

              <ul className="divide-y border rounded-lg">
                {suppliers.map((sup) => (
                  <li key={sup.id} className="p-4 flex justify-between items-center">
                    <div>
                      <p className="font-semibold text-slate-800">{sup.name}</p>
                      <p className="text-xs text-slate-500">{sup.contactInfo || "No contact info"}</p>
                    </div>
                    <span className="text-xs bg-purple-100 text-purple-800 px-3 py-1 rounded-full font-medium">
                      Active Supplier
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* ENGINEERS TAB */}
          {activeTab === "engineers" && (
            <div className="space-y-8">
              <div className="bg-white p-6 rounded-xl border shadow-sm mb-6">
                <h3 className="text-lg font-bold text-slate-900 mb-4">Register New Field Engineer</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const target = e.currentTarget as typeof e.currentTarget & {
                      email: { value: string };
                      password: { value: string };
                    };

                    try {
                      await api.post("/procurement/engineers", {
                        email: target.email.value,
                        password: target.password.value,
                      });
                      alert("Engineer account created successfully with a temporary password!");
                      target.reset();
                      fetchData();
                    } catch (err: any) {
                      alert(err.message || "Failed to create engineer account");
                    }
                  }}
                  className="grid grid-cols-1 md:grid-cols-3 gap-4"
                >
                  <input
                    type="email"
                    name="email"
                    required
                    placeholder="engineer@company.com"
                    className="border rounded-lg px-4 py-2.5 bg-slate-50 outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                  <input
                    type="password"
                    name="password"
                    required
                    placeholder="Temporary Password"
                    className="border rounded-lg px-4 py-2.5 bg-slate-50 outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                  <button
                    type="submit"
                    className="bg-blue-600 text-white px-6 py-2.5 rounded-lg hover:bg-blue-700 font-semibold text-sm transition shadow"
                  >
                    Create Engineer Account
                  </button>
                </form>
              </div>

              <div className="bg-slate-50 p-6 rounded-lg border">
                <h3 className="text-lg font-semibold mb-4">Assign Engineer to Site</h3>
                <form onSubmit={handleAssignEngineer} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <select
                    value={selectedEngineerId}
                    onChange={(e) => setSelectedEngineerId(e.target.value)}
                    className="border rounded-md px-4 py-2 bg-white"
                  >
                    <option value="">-- Choose Engineer --</option>
                    {engineers.map((eng) => (
                      <option key={eng.id} value={eng.id}>
                        {eng.email}
                      </option>
                    ))}
                  </select>

                  <select
                    value={selectedSiteId}
                    onChange={(e) => setSelectedSiteId(e.target.value)}
                    className="border rounded-md px-4 py-2 bg-white"
                  >
                    <option value="">-- Choose Site --</option>
                    {sites.map((site) => (
                      <option key={site.id} value={site.id}>
                        {site.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="submit"
                    disabled={isAssigning}
                    className="bg-purple-600 text-white px-6 py-2 rounded-md hover:bg-purple-700 font-medium"
                  >
                    Assign Site
                  </button>
                </form>
              </div>

              <ul className="divide-y border rounded-lg">
                {engineers.map((eng) => (
                  <li key={eng.id} className="p-4 flex justify-between items-center">
                    <div>
                      <p className="font-semibold text-slate-800">{eng.email}</p>
                      <div className="flex gap-2 mt-1">
                        {eng.sites?.map((us: any) => (
                          <span
                            key={us.site.id}
                            className="text-xs bg-purple-100 text-purple-800 px-2 py-0.5 rounded"
                          >
                            📍 {us.site.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* HIGHER ADMINS TAB (2 Designated Approvers) */}
          {activeTab === "admins" && (
            <div className="space-y-8">
              <div className="bg-indigo-50 p-6 rounded-xl border border-indigo-100">
                <h3 className="text-lg font-bold text-slate-900 mb-1">Higher Admin Approvers</h3>
                <p className="text-xs text-slate-600">
                  Higher Admins are managed by your company&apos;s admin. You select one of them when sending a reviewed PO for approval.
                </p>
              </div>

              <ul className="divide-y border rounded-lg">
                {admins.map((adm, idx) => (
                  <li key={adm.id} className="p-4 flex justify-between items-center">
                    <div>
                      <p className="font-semibold text-slate-800">{adm.email}</p>
                      <p className="text-xs text-slate-500">Approver #{idx + 1}</p>
                    </div>
                    <span className="text-xs bg-indigo-100 text-indigo-800 px-3 py-1 rounded-full font-semibold">
                      ROLE_ADMIN
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* PROFILE TAB */}
          {activeTab === "profile" && (
            <div className="max-w-lg space-y-4">
              <h3 className="text-lg font-bold text-slate-900">Your Profile</h3>
              <p className="text-xs text-slate-500">
                Your name appears on Purchase Orders when you print them.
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
                  className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg text-sm font-semibold disabled:opacity-50"
                >
                  {isSavingProfile ? "Saving..." : "Save Name"}
                </button>
              </form>
            </div>
          )}
        </div>
      </main>

      {/* REVIEW, ITEM EDITING & NGN PRICING MODAL */}
      {reviewingReq && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 print:hidden">
          <div className="bg-white rounded-xl max-w-4xl w-full p-6 space-y-6 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex justify-between items-start border-b pb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">{reviewingReq.title}</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Site: <strong>{reviewingReq.site?.name}</strong> • Engineer:{" "}
                  {reviewingReq.engineer?.email}
                </p>
              </div>
              <button
                onClick={() => setReviewingReq(null)}
                className="text-slate-400 hover:text-slate-600 font-bold text-xl"
              >
                ✕
              </button>
            </div>

            <div className="bg-slate-50 p-3 rounded text-xs text-slate-700">
              <strong>Purpose of Use:</strong> {reviewingReq.purposeOfUse}
            </div>

            {reviewingReq.status === "PARTLY_RECEIVED" && (
              <div className="bg-teal-50 border border-teal-200 text-teal-900 p-3 rounded text-xs font-medium">
                📦 <strong>Partial Delivery Recorded by Engineer:</strong> Check the received quantities on each item below before making changes.
              </div>
            )}

            {/* Supplier & Tax Selection */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Assign Supplier
                </label>
                <select
                  value={selectedSupplierId}
                  onChange={(e) => setSelectedSupplierId(e.target.value)}
                  className="w-full border rounded p-2 text-sm bg-white"
                >
                  <option value="">-- Choose Supplier --</option>
                  {suppliers.map((sup) => (
                    <option key={sup.id} value={sup.id}>
                      {sup.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Tax Rate (%)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={taxRate}
                  onChange={(e) => setTaxRate(parseFloat(e.target.value) || 0)}
                  className="w-full border rounded p-2 text-sm bg-white"
                  placeholder="e.g. 7.50"
                />
              </div>
            </div>

            {/* Editable Items & NGN Pricing Table */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <h3 className="text-sm font-bold text-slate-800">
                  Edit Materials, Quantities & Naira (₦) Pricing
                </h3>
                <button
                  type="button"
                  onClick={handleAddReviewItem}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold px-3 py-1 rounded"
                >
                  + Add Material
                </button>
              </div>

              <div className="space-y-2">
                {editItems.map((item, idx) => {
                  const lineTotal = Number(item.quantity || 0) * Number(item.unitPrice || 0);
                  return (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2 rounded border text-xs"
                    >
                      <select
                        value={item.categoryId}
                        onChange={(e) => handleReviewItemChange(idx, "categoryId", e.target.value)}
                        className="col-span-2 border rounded px-2 py-1 bg-white"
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
                        onChange={(e) => handleReviewItemChange(idx, "description", e.target.value)}
                        placeholder="Material"
                        className="col-span-3 border rounded px-2 py-1 bg-white"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={item.quantity}
                        onChange={(e) => handleReviewItemChange(idx, "quantity", e.target.value)}
                        placeholder="Qty"
                        className="col-span-2 border rounded px-2 py-1 bg-white"
                      />
                      <input
                        type="text"
                        value={item.unit}
                        onChange={(e) => handleReviewItemChange(idx, "unit", e.target.value)}
                        placeholder="Unit"
                        className="col-span-1 border rounded px-2 py-1 bg-white"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={item.unitPrice}
                        onChange={(e) => handleReviewItemChange(idx, "unitPrice", e.target.value)}
                        placeholder="₦ Price"
                        className="col-span-2 border rounded px-2 py-1 bg-white"
                      />
                      <div className="col-span-1 text-right font-bold">
                        {formatNGN(lineTotal)}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveReviewItem(idx)}
                        className="col-span-1 text-red-600 font-bold text-center"
                      >
                        ✕
                      </button>
                      {(item.receivedQuantity > 0 || reviewingReq.status === "PARTLY_RECEIVED") && (
                        <div className="col-span-12 text-[11px] text-teal-800 bg-teal-50 border border-teal-200 rounded px-2 py-1 mt-1">
                          Engineer Received: <strong>{item.receivedQuantity || 0} / {item.quantity} {item.unit}</strong>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Totals Summary (NGN) */}
            <div className="bg-slate-50 p-4 rounded-lg space-y-1 text-right text-sm">
              <p className="text-slate-600">
                Subtotal: <span className="font-bold text-slate-900">{formatNGN(subtotal)}</span>
              </p>
              <p className="text-slate-600">
                Tax ({taxRate}%):{" "}
                <span className="font-bold text-slate-900">{formatNGN(taxAmount)}</span>
              </p>
              <p className="text-lg font-bold text-blue-600">
                Grand Total: {formatNGN(grandTotal)}
              </p>
            </div>

            {/* Workflow Action Buttons */}
            <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t">
              <div className="flex gap-2">
                {reviewingReq.approvalStatus === "APPROVED" && (
                  <>
                    <button
                      onClick={() => handleUpdateStatus(reviewingReq.id, "ORDERED")}
                      className="bg-purple-600 text-white px-3 py-2 rounded text-xs font-semibold hover:bg-purple-700"
                    >
                      Mark as Ordered
                    </button>
                    <button
                      onClick={() => handleUpdateStatus(reviewingReq.id, "ON_HOLD")}
                      className="bg-orange-600 text-white px-3 py-2 rounded text-xs font-semibold hover:bg-orange-700"
                    >
                      Put On Hold
                    </button>
                  </>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => handleSaveReview(false)}
                  disabled={isSavingReview}
                  className="bg-blue-600 text-white px-5 py-2 rounded-md font-semibold text-xs hover:bg-blue-700 disabled:opacity-50"
                >
                  {isSavingReview ? "Saving..." : "Save Changes & Pricing"}
                </button>
                {(reviewingReq.status === "PENDING" || reviewingReq.status === "REJECTED") && (
                  <button
                    onClick={() => handleSaveReview(true)}
                    disabled={isSavingReview}
                    className="bg-indigo-600 text-white px-5 py-2 rounded-md font-semibold text-xs hover:bg-indigo-700 disabled:opacity-50"
                  >
                    Save &amp; Choose Admin for Approval →
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* COMPLETED SITE POs READ-ONLY MODAL */}
      {viewingArchivedSite && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 print:hidden">
          <div className="bg-white rounded-xl max-w-4xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl text-black">
            <div className="flex justify-between items-center border-b pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {viewingArchivedSite.name} — Completed Site POs (Read-Only)
                </h3>
                <p className="text-xs text-slate-500">
                  Viewing archived site Purchase Orders without editing.
                </p>
              </div>
              <button
                onClick={() => setViewingArchivedSite(null)}
                className="text-slate-400 hover:text-black font-bold text-xl"
              >
                ✕
              </button>
            </div>

            {(!viewingArchivedSite.requisitions || viewingArchivedSite.requisitions.length === 0) ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No Purchase Orders were created for this site.
              </p>
            ) : (
              <div className="space-y-3">
                {viewingArchivedSite.requisitions.map((req: any) => (
                  <div key={req.id} className="border rounded-lg p-4 bg-slate-50 space-y-2 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-sm text-slate-900">{req.title}</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-200 font-semibold">
                        {req.status}
                      </span>
                    </div>
                    <p className="text-slate-600">
                      Engineer: {req.engineer?.name || req.engineer?.email} • Supplier:{" "}
                      {req.supplier?.name || "—"} • Date:{" "}
                      {new Date(req.createdAt).toLocaleDateString()}
                    </p>
                    <p className="text-slate-700">
                      <strong>Purpose:</strong> {req.purposeOfUse}
                    </p>
                    <table className="w-full text-left border-t pt-1">
                      <thead>
                        <tr className="text-slate-500 uppercase">
                          <th className="py-1">Item</th>
                          <th className="py-1">Category</th>
                          <th className="py-1">Qty</th>
                          <th className="py-1 text-right">Total (₦)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {(req.items || []).map((it: any) => (
                          <tr key={it.id}>
                            <td className="py-1 font-medium">{it.description}</td>
                            <td className="py-1">{it.category?.name || "—"}</td>
                            <td className="py-1">
                              {it.quantity} {it.unit}
                            </td>
                            <td className="py-1 text-right">{formatNGN(it.totalPrice || 0)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* EDIT SITE NAME MODAL */}
      {editingSite && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 print:hidden">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editSiteName.trim()) return;
              try {
                await api.patch(`/procurement/sites/${editingSite.id}`, {
                  name: editSiteName.trim(),
                });
                alert("Site updated! Higher Admin has been notified.");
                setEditingSite(null);
                fetchData();
              } catch {
                alert("Failed to update site.");
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl text-black"
          >
            <h3 className="text-lg font-bold">Edit Site</h3>
            <input
              type="text"
              required
              value={editSiteName}
              onChange={(e) => setEditSiteName(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingSite(null)}
                className="px-4 py-2 border rounded-lg text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold"
              >
                Save Site
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DELETE PO WITH REASON MODAL */}
      {deletingReq && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-[95] print:hidden">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!deleteReason.trim()) return;
              setIsDeletingPO(true);
              try {
                await api.patch(`/procurement/requisitions/${deletingReq.id}/officer-delete`, {
                  reason: deleteReason.trim(),
                });
                alert("PO deleted. Both the Higher Admin and Field Engineer have been notified.");
                setDeletingReq(null);
                setDeleteReason("");
                fetchData();
              } catch (err: any) {
                alert(err.message || "Failed to delete PO.");
              } finally {
                setIsDeletingPO(false);
              }
            }}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-black"
          >
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="text-lg font-bold text-slate-900">Delete Purchase Order</h3>
              <button
                type="button"
                onClick={() => setDeletingReq(null)}
                className="text-slate-400 hover:text-black font-bold"
              >
                ✕
              </button>
            </div>
            <p className="text-sm text-slate-600">
              Deleting <strong>{deletingReq.title}</strong> will notify both the Higher Admin and the Field Engineer.
            </p>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                Reason for Deletion *
              </label>
              <textarea
                rows={3}
                required
                value={deleteReason}
                onChange={(e) => setDeleteReason(e.target.value)}
                placeholder="Explain why this PO is being deleted..."
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingReq(null)}
                className="px-4 py-2 border rounded-lg text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isDeletingPO}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50"
              >
                {isDeletingPO ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADMIN EDITED PO POPUP */}
      {adminEditedAlerts.length > 0 && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-[90] print:hidden">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl text-black">
            <div className="flex items-center gap-3 border-b pb-3">
              <span className="text-2xl">🔔</span>
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  PO Edited by Higher Admin
                </h3>
                <p className="text-xs text-slate-500">
                  The following Purchase Order(s) were modified by a Higher Admin:
                </p>
              </div>
            </div>

            <div className="space-y-3 max-h-64 overflow-y-auto">
              {adminEditedAlerts.map((req) => (
                <div
                  key={req.id}
                  className="bg-indigo-50 border border-indigo-200 rounded-lg p-3 text-sm space-y-1"
                >
                  <p className="font-bold text-slate-900">{req.title}</p>
                  <p className="text-xs text-indigo-800 font-medium">
                    {req.officerChangeNotice}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={async () => {
                  try {
                    await Promise.all(
                      adminEditedAlerts.map((req) =>
                        api.patch(`/procurement/requisitions/${req.id}/acknowledge-officer-notice`, {})
                      )
                    );
                  } catch {
                    // ignore
                  }
                  setAdminEditedAlerts([]);
                  fetchData();
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded-lg text-sm font-semibold"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FORCED PASSWORD RESET MODAL */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-[100] print:hidden">
          <div className="bg-white rounded-2xl max-w-md w-full p-8 space-y-4 shadow-xl text-black">
            <h2 className="text-2xl font-bold text-center">Secure Your Account</h2>
            <p className="text-sm text-slate-600 text-center">
              Please replace your temporary password with a private password to continue.
            </p>
            <form onSubmit={handlePasswordUpdate} className="space-y-4">
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password"
                className="w-full border rounded-lg px-4 py-2.5"
              />
              <button
                type="submit"
                disabled={isUpdatingPassword}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-lg font-semibold disabled:opacity-50"
              >
                {isUpdatingPassword ? "Saving..." : "Save New Password"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SELECT ADMIN FOR APPROVAL MODAL */}
      {dispatchingReq && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 print:hidden">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-5 shadow-2xl">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="text-lg font-bold">Select Approving Admin</h3>
              <button
                onClick={() => setDispatchingReq(null)}
                className="text-slate-400 hover:text-black font-bold"
              >
                ✕
              </button>
            </div>

            <p className="text-sm text-slate-600">
              Choose which Higher Admin should review and approve{" "}
              <strong>{dispatchingReq.title}</strong>:
            </p>

            {admins.length === 0 ? (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 p-3 rounded text-xs">
                No Higher Admin accounts found. Ask your company admin to add an approver from the
                Team tab of the admin dashboard.
              </div>
            ) : (
              <div className="space-y-2">
                {admins.map((admin, idx) => (
                  <label
                    key={admin.id}
                    className={`flex items-center gap-3 p-3 border rounded-lg cursor-pointer ${
                      chosenAdminId === admin.id
                        ? "border-indigo-600 bg-indigo-50"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="selectedAdmin"
                      value={admin.id}
                      checked={chosenAdminId === admin.id}
                      onChange={() => setChosenAdminId(admin.id)}
                    />
                    <div>
                      <p className="font-semibold text-sm">{admin.email}</p>
                      <p className="text-xs text-slate-500">Higher Admin #{idx + 1}</p>
                    </div>
                  </label>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDispatchingReq(null)}
                className="px-4 py-2 rounded text-sm border"
              >
                Cancel
              </button>
              <button
                onClick={handleSendToAdmin}
                disabled={isDispatching || admins.length === 0 || !chosenAdminId}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded text-sm font-semibold disabled:opacity-50"
              >
                {isDispatching ? "Sending..." : "Send PO for Approval"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRINTABLE A4 PURCHASE ORDER MODAL (NGN) */}
      {printableReq && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 print:p-0 print:static print:block print:bg-white">
          <div className="bg-white rounded-xl max-w-4xl w-full p-8 space-y-6 max-h-[95vh] overflow-y-auto print:max-w-none print:max-h-none print:overflow-visible print:shadow-none print:w-full print:p-0 print:rounded-none">
            <div className="flex justify-between items-center border-b pb-4 print:hidden">
              <h2 className="text-lg font-bold">A4 Purchase Order Document</h2>
              <div className="space-x-3">
                <button
                  onClick={() => window.print()}
                  className="bg-blue-600 text-white px-4 py-2 rounded text-xs font-bold hover:bg-blue-700"
                >
                  🖨️ Print Document / Save PDF
                </button>
                <button
                  onClick={() => setPrintableReq(null)}
                  className="bg-slate-200 text-slate-700 px-4 py-2 rounded text-xs font-bold hover:bg-slate-300"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="border p-6 rounded-lg space-y-4 bg-white text-slate-900 print:border-none print:p-0 print:space-y-2.5">
              <div className="flex justify-between items-start border-b pb-3 print:pb-2">
                <div>
                  <h1 className="text-3xl font-extrabold text-blue-900 tracking-tight">UniProcure</h1>
                  <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold mt-1">
                    Official Purchase Requisition & Order Form
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-slate-800">{printableReq.title}</p>
                  <p className="text-xs text-slate-500 font-mono">
                    PO-REF: {printableReq.id.slice(0, 8).toUpperCase()}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Date: {new Date(printableReq.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 p-3 rounded border print:p-2">
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Site Details</p>
                  <p className="font-bold text-slate-800 mt-0.5">{printableReq.site?.name}</p>
                  <p className="text-[11px] text-slate-600">
                    Field Engineer: {printableReq.engineer?.name || printableReq.engineer?.email}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase">Supplier Details</p>
                  <p className="font-bold text-slate-800 mt-0.5">
                    {printableReq.supplier?.name || "Unassigned / Pending Officer Review"}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {printableReq.supplier?.contactInfo || "No contact info attached"}
                  </p>
                </div>
              </div>

              <div className="text-xs">
                <p className="text-[10px] font-bold text-slate-500 uppercase">Purpose of Use</p>
                <p className="text-slate-800 mt-0.5 italic bg-slate-50 px-3 py-1.5 rounded border print:py-1">
                  "{printableReq.purposeOfUse}"
                </p>
              </div>

              <div>
                <p className="text-[10px] font-bold text-slate-500 uppercase mb-1">
                  Material Requirements Breakdown (NGN ₦)
                </p>
                <table className="w-full text-left text-[11px] print:text-[10px] border border-slate-300">
                  <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                    <tr>
                      <th className="px-2 py-1 print:px-1.5 print:py-0.5 border-b border-r">Item Description</th>
                      <th className="px-2 py-1 print:px-1.5 print:py-0.5 border-b border-r">Category</th>
                      <th className="px-2 py-1 print:px-1.5 print:py-0.5 border-b border-r text-center">Qty</th>
                      <th className="px-2 py-1 print:px-1.5 print:py-0.5 border-b border-r text-center">Unit</th>
                      <th className="px-2 py-1 print:px-1.5 print:py-0.5 border-b border-r text-right">Unit Price (₦)</th>
                      <th className="px-2 py-1 print:px-1.5 print:py-0.5 border-b text-right">Total (₦)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {printableReq.items?.map((item: any) => (
                      <tr key={item.id} className="print:leading-tight">
                        <td className="px-2 py-1 print:px-1.5 print:py-0.5 border-r font-medium">{item.description}</td>
                        <td className="px-2 py-1 print:px-1.5 print:py-0.5 border-r text-slate-600">{item.category?.name || "N/A"}</td>
                        <td className="px-2 py-1 print:px-1.5 print:py-0.5 border-r text-center">{item.quantity}</td>
                        <td className="px-2 py-1 print:px-1.5 print:py-0.5 border-r text-center">{item.unit}</td>
                        <td className="px-2 py-1 print:px-1.5 print:py-0.5 border-r text-right font-mono">
                          {item.unitPrice ? formatNGN(item.unitPrice) : "-"}
                        </td>
                        <td className="px-2 py-1 print:px-1.5 print:py-0.5 text-right font-mono font-bold">
                          {item.totalPrice ? formatNGN(item.totalPrice) : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <div className="w-64 space-y-0.5 text-right text-xs">
                  <div className="flex justify-between py-0.5 border-b">
                    <span className="text-slate-600">Subtotal:</span>
                    <span className="font-bold">
                      {formatNGN(
                        printableReq.items?.reduce(
                          (acc: number, i: any) => acc + (i.totalPrice || 0),
                          0
                        )
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between py-0.5 border-b">
                    <span className="text-slate-600">Tax ({printableReq.tax || 0}%):</span>
                    <span className="font-bold">
                      {formatNGN(
                        printableReq.items?.reduce(
                          (acc: number, i: any) => acc + (i.totalPrice || 0),
                          0
                        ) *
                          ((printableReq.tax || 0) / 100)
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 text-sm border-b-2 border-slate-900">
                    <span className="font-bold text-slate-900">Grand Total:</span>
                    <span className="font-bold text-blue-900">
                      {formatNGN(
                        printableReq.items?.reduce(
                          (acc: number, i: any) => acc + (i.totalPrice || 0),
                          0
                        ) *
                          (1 + (printableReq.tax || 0) / 100)
                      )}
                    </span>
                  </div>
                </div>
              </div>

              <p className="text-[11px] print:text-[10px] text-slate-700 bg-slate-50 border rounded px-3 py-1.5 print:py-1">
                <strong>Note:</strong> Release of payment takes between 72 hours and 3 weeks after checking the quantity and quality of delivered materials
              </p>

              <div className="pt-3 border-t mt-3 print:pt-2 print:mt-2 print:break-inside-avoid">
                <p className="text-[10px] font-bold text-slate-500 uppercase mb-2 print:mb-1">
                  Authorizations &amp; Signatures
                </p>
                <div className="grid grid-cols-3 gap-6 text-center text-xs">
                  <div>
                    <div className="border-b border-slate-400 h-12 print:h-10 mb-1 flex items-end justify-center pb-0.5">
                      {printableReq.assignedAdmin?.eSignature &&
                        (printableReq.approvalStatus === "APPROVED" ||
                          ["APPROVED", "ORDERED", "PARTLY_RECEIVED", "RECEIVED"].includes(
                            printableReq.status
                          )) && (
                          <img
                            src={printableReq.assignedAdmin.eSignature}
                            alt="Higher Admin E-Signature"
                            className="max-h-11 print:max-h-9 object-contain"
                          />
                        )}
                    </div>
                    <p className="font-bold text-slate-800">Higher Admin</p>
                    <p className="text-slate-600 text-[10px] font-medium">
                      {printableReq.assignedAdmin?.name ||
                        printableReq.assignedAdmin?.email ||
                        "Final Authorization"}
                    </p>
                  </div>
                  <div>
                    <div className="border-b border-slate-400 h-12 print:h-10 mb-1"></div>
                    <p className="font-bold text-slate-800">Accounting</p>
                    <p className="text-slate-400 text-[10px]">Financial Clearance</p>
                  </div>
                  <div>
                    <div className="border-b border-slate-400 h-12 print:h-10 mb-1"></div>
                    <p className="font-bold text-slate-800">Procurement Officer</p>
                    <p className="text-slate-600 text-[10px] font-medium">
                      {user?.name || user?.email || "Verification & Pricing"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}