import { useState, useRef, useEffect } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { Toaster, toast } from "sonner";
import { Id } from "../convex/_generated/dataModel";

interface LoginScreenProps {
  onLogin: (name: string, id: Id<"users">) => void;
}

interface ShareFormProps {
  userId: Id<"users">;
}

interface SharedItemsProps {
  userId: Id<"users">;
}

interface AdminLoginProps {
  onAdminLogin: () => void;
}

interface AdminPanelProps {
  onLogout: () => void;
}

export default function App() {
  const [currentPath, setCurrentPath] = useState(window.location.pathname);
  const [userName, setUserName] = useState<string | null>(localStorage.getItem("userName"));
  const [userId, setUserId] = useState<Id<"users"> | null>(localStorage.getItem("userId") as Id<"users"> | null);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(localStorage.getItem("adminLoggedIn") === "true");
  const updateLastSeen = useMutation(api.users.updateLastSeen);
  
  // Listen for navigation changes
  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
    };
    
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Update lastSeen periodically for active users
  useEffect(() => {
    if (userId) {
      const interval = setInterval(() => {
        updateLastSeen({ userId });
      }, 60000); // Every minute
      return () => clearInterval(interval);
    }
  }, [userId, updateLastSeen]);

  // Admin portal route
  if (currentPath === '/admin') {
    if (!isAdminLoggedIn) {
      return <AdminLogin onAdminLogin={() => {
        setIsAdminLoggedIn(true);
        localStorage.setItem("adminLoggedIn", "true");
      }} />;
    }
    return <AdminPanel onLogout={() => {
      setIsAdminLoggedIn(false);
      localStorage.removeItem("adminLoggedIn");
      window.history.pushState({}, '', '/');
      setCurrentPath('/');
    }} />;
  }

  // Regular user portal
  if (!userName || !userId) {
    return <LoginScreen onLogin={(name, id) => {
      setUserName(name);
      setUserId(id);
      localStorage.setItem("userName", name);
      localStorage.setItem("userId", id);
    }} />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-10 bg-white/80 backdrop-blur-sm p-4 flex justify-between items-center border-b">
        <h2 className="text-xl font-semibold">ShareSpace</h2>
        <div className="flex items-center gap-4">
          <ActiveUsers />
          <span>Welcome, {userName}!</span>
          <button
            onClick={() => {
              localStorage.clear();
              window.location.reload();
            }}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            Logout
          </button>
        </div>
      </header>

      <main className="flex-1 p-8">
        <div className="max-w-6xl mx-auto">
          <ShareForm userId={userId} />
          <SharedItems userId={userId} />
        </div>
      </main>
      <Toaster />
    </div>
  );
}

function AdminLogin({ onAdminLogin }: AdminLoginProps) {
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    // Check password
    if (password === "ylv2ul2lq") {
      onAdminLogin();
      toast.success("Admin login successful!");
    } else {
      toast.error("Invalid password");
    }
    
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-lg shadow-lg w-full max-w-md">
        <h1 className="text-2xl font-bold mb-6 text-center">Admin Portal</h1>
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full p-3 border rounded focus:outline-none focus:border-blue-500"
              placeholder="Enter admin password"
              required
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-red-500 text-white p-3 rounded hover:bg-red-600 disabled:opacity-50"
          >
            {isLoading ? "Logging in..." : "Login as Admin"}
          </button>
        </form>
        <button
          onClick={() => {
            window.history.pushState({}, '', '/');
            window.location.reload();
          }}
          className="w-full mt-4 text-gray-500 hover:text-gray-700"
        >
          Back to ShareSpace
        </button>
      </div>
    </div>
  );
}

function LoginScreen({ onLogin }: LoginScreenProps) {
  const [isLoading, setIsLoading] = useState(false);
  const generateUsername = useMutation(api.users.generateRandomUsername);

  const handleJoin = async () => {
    setIsLoading(true);
    try {
      const result = await generateUsername();
      onLogin(result.username, result.userId);
    } catch (err) {
      toast.error("Failed to join. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-lg shadow-lg w-full max-w-md text-center">
        <h1 className="text-2xl font-bold mb-6">Welcome to ShareSpace</h1>
        <p className="text-gray-600 mb-6">
          Click below to join with a random username and start sharing!
        </p>
        <button
          onClick={handleJoin}
          disabled={isLoading}
          className="w-full bg-blue-500 text-white p-3 rounded hover:bg-blue-600 disabled:opacity-50"
        >
          {isLoading ? "Joining..." : "Join ShareSpace"}
        </button>
      </div>
    </div>
  );
}

function ActiveUsers() {
  const activeUsers = useQuery(api.users.getActiveUsers);
  return (
    <div className="text-sm text-gray-600">
      {activeUsers?.length ?? 0} active users
    </div>
  );
}

function ShareForm({ userId }: ShareFormProps) {
  const [note, setNote] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const generateUploadUrl = useMutation(api.sharing.generateUploadUrl);
  const shareItem = useMutation(api.sharing.shareItem);
  const updateLastSeen = useMutation(api.users.updateLastSeen);

  const handleShare = async (
    type: "file" | "note" | "link",
    content: string,
    fileName?: string,
    fileId?: Id<"_storage">
  ) => {
    try {
      await shareItem({
        type,
        content,
        fileName,
        fileId,
        ownerId: userId,
      });
      await updateLastSeen({ userId });
      toast.success("Shared successfully!");
    } catch (err: any) {
      toast.error(err.message || "Failed to share item");
    }
  };

  const handleFileUpload = async (file: File) => {
    try {
      const postUrl = await generateUploadUrl();
      const result = await fetch(postUrl, {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      });
      const { storageId } = await result.json();
      await handleShare("file", "", file.name, storageId);
    } catch (err) {
      toast.error("Failed to upload file");
    }
  };

  const handleFileDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const files = e.dataTransfer?.files;
    if (files?.length) {
      await handleFileUpload(files[0]);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files?.length) {
      await handleFileUpload(files[0]);
    }
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.indexOf('image') !== -1) {
          const file = item.getAsFile();
          if (file) {
            await handleFileUpload(file);
            return;
          }
        }
      }
    }
  };

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (note.trim()) {
      await handleShare("note", note);
      setNote("");
    }
  };

  return (
    <div className="mb-8 space-y-4">
      <div
        onDrop={handleFileDrop}
        onDragOver={(e) => e.preventDefault()}
        onPaste={handlePaste}
        className="border-2 border-dashed p-8 rounded-lg text-center cursor-pointer"
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileSelect}
          className="hidden"
        />
        <p>Drag & drop files, click to upload, or paste images from clipboard</p>
      </div>

      <form onSubmit={handleNoteSubmit} className="space-y-2">
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onPaste={handlePaste}
          placeholder="Share a note or paste a link..."
          className="w-full p-2 border rounded"
          rows={3}
        />
        <button
          type="submit"
          disabled={!note.trim()}
          className="bg-blue-500 text-white px-4 py-2 rounded disabled:opacity-50"
        >
          Share
        </button>
      </form>
    </div>
  );
}

interface SharedItem {
  _id: Id<"sharedItems">;
  type: "file" | "note" | "link";
  content: string;
  fileName?: string;
  fileId?: Id<"_storage">;
  ownerId: Id<"users">;
  _creationTime: number;
  url?: string | null;
  owner: { name: string } | null;
}

function SharedItems({ userId }: SharedItemsProps) {
  const items = useQuery(api.sharing.listItems) as SharedItem[] | undefined;
  const deleteItem = useMutation(api.sharing.deleteItem);
  const trackUsage = useMutation(api.sharing.trackUsage);
  const updateLastSeen = useMutation(api.users.updateLastSeen);

  const handleDelete = async (itemId: Id<"sharedItems">) => {
    try {
      await deleteItem({ itemId, userId });
      await updateLastSeen({ userId });
      toast.success("Item deleted!");
    } catch (err: any) {
      toast.error(err.message || "Failed to delete item");
    }
  };

  const handleDownload = async (item: SharedItem) => {
    if (item.url) {
      await trackUsage({ itemId: item._id, userId, action: "download" });
      window.open(item.url, '_blank');
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied to clipboard!");
    } catch (err) {
      toast.error("Failed to copy to clipboard");
    }
  };

  if (!items) return <div>Loading...</div>;

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Shared Items</h2>
      <div className="grid gap-4">
        {items.map((item) => (
          <div key={item._id} className="border rounded p-4">
            <div className="flex justify-between items-start mb-2">
              <div>
                <span className="text-sm text-gray-500">
                  Shared by {item.owner?.name}
                </span>
                {item.ownerId === userId && (
                  <button
                    onClick={() => handleDelete(item._id)}
                    className="ml-4 text-red-500 text-sm hover:underline"
                  >
                    Delete
                  </button>
                )}
              </div>
              <span className="text-sm text-gray-500">
                {new Date(item._creationTime).toLocaleString()}
              </span>
            </div>

            {item.type === "file" && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span 
                    onClick={() => handleDownload(item)}
                    className="cursor-pointer hover:text-blue-500 underline"
                  >
                    {item.fileName}
                  </span>
                  <button
                    onClick={() => copyToClipboard(item.url || "")}
                    className="text-xs bg-gray-100 px-2 py-1 rounded hover:bg-gray-200"
                  >
                    Copy Link
                  </button>
                </div>
                {item.url && item.url.match(/\.(jpg|jpeg|png|gif)$/i) && (
                  <img src={item.url} alt={item.fileName} className="mt-2 max-h-48 object-contain" />
                )}
              </div>
            )}

            {item.type === "note" && (
              <div className="space-y-2">
                <div className="whitespace-pre-wrap">{item.content}</div>
                <button
                  onClick={() => copyToClipboard(item.content)}
                  className="text-xs bg-gray-100 px-2 py-1 rounded hover:bg-gray-200"
                >
                  Copy Text
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminPanel({ onLogout }: AdminPanelProps) {
  const [activeAdminTab, setActiveAdminTab] = useState<"users" | "stats" | "items">("users");
  const allUsers = useQuery(api.admin.getAllUsers);
  const usageStats = useQuery(api.admin.getUsageStats);
  const allItems = useQuery(api.admin.getAllItems);
  const toggleUserStatus = useMutation(api.admin.toggleUserStatus);
  const deleteAnyItem = useMutation(api.admin.deleteAnyItem);

  const handleToggleStatus = async (targetUserId: Id<"users">, isActive: boolean) => {
    try {
      await toggleUserStatus({ targetUserId, isActive });
      toast.success(`User ${isActive ? 'activated' : 'deactivated'} successfully!`);
    } catch (err: any) {
      toast.error(err.message || "Failed to update user status");
    }
  };

  const handleDeleteItem = async (itemId: Id<"sharedItems">) => {
    try {
      await deleteAnyItem({ itemId });
      toast.success("Item deleted successfully!");
    } catch (err: any) {
      toast.error(err.message || "Failed to delete item");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm p-4 flex justify-between items-center">
        <h1 className="text-2xl font-bold text-red-600">Admin Portal</h1>
        <button
          onClick={onLogout}
          className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600"
        >
          Logout
        </button>
      </header>

      <div className="p-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex gap-4 border-b">
            <button
              onClick={() => setActiveAdminTab("users")}
              className={`px-4 py-2 ${
                activeAdminTab === "users" 
                  ? "border-b-2 border-red-500 text-red-600" 
                  : "text-gray-600"
              }`}
            >
              User Management
            </button>
            <button
              onClick={() => setActiveAdminTab("stats")}
              className={`px-4 py-2 ${
                activeAdminTab === "stats" 
                  ? "border-b-2 border-red-500 text-red-600" 
                  : "text-gray-600"
              }`}
            >
              Statistics
            </button>
            <button
              onClick={() => setActiveAdminTab("items")}
              className={`px-4 py-2 ${
                activeAdminTab === "items" 
                  ? "border-b-2 border-red-500 text-red-600" 
                  : "text-gray-600"
              }`}
            >
              All Items
            </button>
          </div>

          {activeAdminTab === "users" && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">All Users</h3>
              <div className="grid gap-4">
                {allUsers?.map((user) => (
                  <div key={user._id} className="bg-white border rounded p-4 flex justify-between items-center">
                    <div>
                      <span className="font-medium">{user.name}</span>
                      <span className={`ml-2 px-2 py-1 text-xs rounded ${
                        user.isActive 
                          ? "bg-green-100 text-green-800" 
                          : "bg-gray-100 text-gray-800"
                      }`}>
                        {user.isActive ? "Active" : "Inactive"}
                      </span>
                      <span className="ml-2 text-sm text-gray-500">
                        Last seen: {new Date(user.lastSeen).toLocaleString()}
                      </span>
                    </div>
                    <button
                      onClick={() => handleToggleStatus(user._id, !user.isActive)}
                      className={`px-3 py-1 text-sm rounded ${
                        user.isActive 
                          ? "bg-red-500 text-white hover:bg-red-600" 
                          : "bg-green-500 text-white hover:bg-green-600"
                      }`}
                    >
                      {user.isActive ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeAdminTab === "stats" && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Platform Statistics</h3>
              {usageStats && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-blue-50 p-4 rounded">
                    <div className="text-2xl font-bold text-blue-600">{usageStats.totalItems}</div>
                    <div className="text-sm text-gray-600">Total Items</div>
                  </div>
                  <div className="bg-green-50 p-4 rounded">
                    <div className="text-2xl font-bold text-green-600">{usageStats.totalUsage}</div>
                    <div className="text-sm text-gray-600">Total Usage</div>
                  </div>
                  <div className="bg-purple-50 p-4 rounded">
                    <div className="text-2xl font-bold text-purple-600">{usageStats.itemsByType.file}</div>
                    <div className="text-sm text-gray-600">Files</div>
                  </div>
                  <div className="bg-orange-50 p-4 rounded">
                    <div className="text-2xl font-bold text-orange-600">{usageStats.itemsByType.note}</div>
                    <div className="text-sm text-gray-600">Notes</div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeAdminTab === "items" && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">All Shared Items</h3>
              <div className="grid gap-4">
                {allItems?.map((item) => (
                  <div key={item._id} className="bg-white border rounded p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <span className="text-sm text-gray-500">
                          Shared by {item.owner?.name}
                        </span>
                        <button
                          onClick={() => handleDeleteItem(item._id)}
                          className="ml-4 text-red-500 text-sm hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                      <span className="text-sm text-gray-500">
                        {new Date(item._creationTime).toLocaleString()}
                      </span>
                    </div>

                    {item.type === "file" && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{item.fileName}</span>
                          <span className="text-xs bg-blue-100 px-2 py-1 rounded">File</span>
                        </div>
                        {item.url && item.url.match(/\.(jpg|jpeg|png|gif)$/i) && (
                          <img src={item.url} alt={item.fileName} className="mt-2 max-h-32 object-contain" />
                        )}
                      </div>
                    )}

                    {item.type === "note" && (
                      <div className="space-y-2">
                        <span className="text-xs bg-green-100 px-2 py-1 rounded">Note</span>
                        <div className="whitespace-pre-wrap text-sm">{item.content}</div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
