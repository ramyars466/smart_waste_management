import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ShieldAlert, Users, Database, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface UserData {
  email: string;
  name: string;
  created_at: string;
  total_scans: number;
}

export default function AdminPage() {
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Simple mock auth for Admin Dashboard based on user plan choices
    const password = prompt("Please enter the Admin Password (hint: admin123):");
    if (password === 'admin123') {
      setAuthorized(true);
      fetchUsers();
    } else {
      alert("Unauthorized Access!");
      navigate('/');
    }
  }, [navigate]);

  const fetchUsers = async () => {
    try {
      const res = await fetch('http://localhost:8000/api/v1/admin/users');
      const data = await res.json();
      if (data.success) {
        setUsers(data.users);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (!authorized) return null;

  return (
    <div className="min-h-screen bg-background relative p-6 font-sans">
      <div className="noise-overlay" />
      
      {/* Decorative Blob */}
      <div className="fixed top-0 left-0 w-full h-64 bg-red-500/10 rounded-full blur-[120px] -translate-y-1/2 pointer-events-none" />

      <div className="max-w-4xl mx-auto mt-10 relative z-10">
        
        <button onClick={() => navigate('/')} className="mb-6 flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to App
        </button>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-4 mb-8"
        >
          <div className="w-14 h-14 bg-red-500/10 rounded-2xl flex items-center justify-center border border-red-500/20 shadow-xl shadow-red-500/10">
            <ShieldAlert className="w-7 h-7 text-red-500" />
          </div>
          <div>
            <h1 className="text-3xl font-display font-bold">Admin Console</h1>
            <p className="text-muted-foreground text-sm flex items-center gap-2">
              <Database className="w-3.5 h-3.5" /> Live Database Overview
            </p>
          </div>
        </motion.div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
            className="waste-card p-6 border-border/50"
          >
            <div className="flex items-center gap-3 mb-2">
              <Users className="w-5 h-5 text-primary" />
              <h2 className="text-sm uppercase tracking-wider font-semibold text-muted-foreground">Total Users</h2>
            </div>
            <p className="text-4xl font-display font-bold">{users.length}</p>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 }}
            className="waste-card p-6 border-border/50"
          >
            <div className="flex items-center gap-3 mb-2">
              <Database className="w-5 h-5 text-emerald-500" />
              <h2 className="text-sm uppercase tracking-wider font-semibold text-muted-foreground">Total Scans across all DB</h2>
            </div>
            <p className="text-4xl font-display font-bold text-emerald-500">
              {users.reduce((acc, user) => acc + user.total_scans, 0)}
            </p>
          </motion.div>
        </div>

        {/* Table */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="waste-card overflow-hidden border-border/50"
        >
          {loading ? (
            <div className="p-10 text-center text-muted-foreground">Loading specific database rows...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-muted/50 border-b border-border/50 uppercase tracking-wider text-[10px] font-semibold text-muted-foreground">
                  <tr>
                    <th className="px-6 py-4">Account Holder / Name</th>
                    <th className="px-6 py-4">Gmail Address</th>
                    <th className="px-6 py-4">Scans Segregated</th>
                    <th className="px-6 py-4">Reg. Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/30">
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-10 text-center text-muted-foreground">
                        No registered users found.
                      </td>
                    </tr>
                  ) : (
                    users.map((u, i) => (
                      <motion.tr 
                        key={u.email}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.4 + (i * 0.05) }}
                        className="hover:bg-muted/30 transition-colors"
                      >
                        <td className="px-6 py-4 font-medium">{u.name}</td>
                        <td className="px-6 py-4 text-muted-foreground">{u.email}</td>
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary/10 text-primary font-mono font-semibold text-xs">
                            {u.total_scans} scans
                          </span>
                        </td>
                        <td className="px-6 py-4 text-muted-foreground text-xs font-mono">
                          {new Date(u.created_at).toLocaleString()}
                        </td>
                      </motion.tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
