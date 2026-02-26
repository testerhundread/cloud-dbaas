import { useState, useEffect } from 'react';
import axios from 'axios';
import Layout from '../components/Layout';

const Backups = () => {
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [databases, setDatabases] = useState([]);
  const [selectedDatabase, setSelectedDatabase] = useState('');
  const [backupType, setBackupType] = useState('full');
  const [showSchedule, setShowSchedule] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({ databaseId: '', schedule: 'daily', retentionDays: 7 });

  useEffect(() => { fetchBackups(); fetchDatabases(); }, []);

  const fetchBackups = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('/api/backups', { headers: { Authorization: `Bearer ${token}` } });
      setBackups(response.data.backups);
    } catch (error) { console.error('Error:', error); }
    finally { setLoading(false); }
  };

  const fetchDatabases = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('/api/databases', { headers: { Authorization: `Bearer ${token}` } });
      setDatabases(response.data.databases);
    } catch (error) { console.error('Error:', error); }
  };

  const createBackup = async (e) => {
    e.preventDefault();
    if (!selectedDatabase) return;
    setCreating(true);
    try {
      const token = localStorage.getItem('token');
      await axios.post('/api/backups', { databaseId: selectedDatabase, backupType }, { headers: { Authorization: `Bearer ${token}` } });
      await fetchBackups();
      setSelectedDatabase('');
    } catch (error) { alert('Failed'); }
    finally { setCreating(false); }
  };

  const deleteBackup = async (id) => {
    if (!window.confirm('Delete?')) return;
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`/api/backups/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      await fetchBackups();
    } catch (error) { console.error(error); }
  };

  const restoreBackup = async (id) => {
    if (!window.confirm('Restore?')) return;
    try {
      const token = localStorage.getItem('token');
      await axios.post(`/api/backups/${id}/restore`, {}, { headers: { Authorization: `Bearer ${token}` } });
      alert('Restore started');
    } catch (error) { console.error(error); }
  };

  const createSchedule = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      await axios.post('/api/backups/schedule', scheduleForm, { headers: { Authorization: `Bearer ${token}` } });
      alert('Done'); setShowSchedule(false);
    } catch (error) { console.error(error); }
  };

  const statusColor = (s) => s === 'completed' ? 'bg-green-100 text-green-800' : s === 'in_progress' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800';

  return (
    <Layout>
      <div className="p-6">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Database Backups</h1>
          <button onClick={() => setShowSchedule(!showSchedule)} className="bg-purple-600 text-white px-4 py-2 rounded-lg">📅 Schedule</button>
        </div>

        {showSchedule && (
          <div className="mb-6 bg-purple-50 p-4 rounded-lg">
            <form onSubmit={createSchedule} className="flex gap-4 items-end">
              <select value={scheduleForm.databaseId} onChange={(e) => setScheduleForm({...scheduleForm, databaseId: e.target.value})} className="border rounded px-3 py-2" required>
                <option value="">Database</option>
                {databases.map(db => <option key={db.id} value={db.id}>{db.name}</option>)}
              </select>
              <select value={scheduleForm.schedule} onChange={(e) => setScheduleForm({...scheduleForm, schedule: e.target.value})} className="border rounded px-3 py-2">
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
              <input type="number" value={scheduleForm.retentionDays} onChange={(e) => setScheduleForm({...scheduleForm, retentionDays: +e.target.value})} className="border rounded px-3 py-2 w-20" min="1" />
              <button type="submit" className="bg-purple-600 text-white px-4 py-2 rounded">Create</button>
            </form>
          </div>
        )}

        <div className="bg-white p-4 rounded-lg shadow mb-6">
          <form onSubmit={createBackup} className="flex gap-4 items-end">
            <div className="flex-1">
              <label className="block text-sm text-gray-600 mb-1">Database</label>
              <select value={selectedDatabase} onChange={(e) => setSelectedDatabase(e.target.value)} className="w-full border rounded px-3 py-2" required>
                <option value="">Select</option>
                {databases.map(db => <option key={db.id} value={db.id}>{db.name} ({db.engine})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">Type</label>
              <select value={backupType} onChange={(e) => setBackupType(e.target.value)} className="border rounded px-3 py-2">
                <option value="full">Full</option>
                <option value="schema">Schema</option>
                <option value="data">Data</option>
              </select>
            </div>
            <button type="submit" disabled={creating || !selectedDatabase} className="bg-blue-600 text-white px-6 py-2 rounded disabled:opacity-50">{creating ? 'Creating...' : 'Create Backup'}</button>
          </form>
        </div>

        <div className="bg-white rounded-lg shadow overflow-hidden">
          {loading ? <div className="p-8 text-center">Loading...</div> : backups.length === 0 ? <div className="p-8 text-center">No backups</div> : (
            <table className="min-w-full divide-y">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Size</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Created</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {backups.map(b => (
                  <tr key={b.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">{b.type}</td>
                    <td className="px-6 py-4">{b.size} MB</td>
                    <td className="px-6 py-4"><span className={`px-2 py-1 text-xs rounded-full ${statusColor(b.status)}`}>{b.status}</span></td>
                    <td className="px-6 py-4">{new Date(b.createdAt).toLocaleString()}</td>
                    <td className="px-6 py-4 text-right">
                      {b.status === 'completed' && (<><button onClick={() => restoreBackup(b.id)} className="text-green-600 mr-3">Restore</button><button onClick={() => deleteBackup(b.id)} className="text-red-600">Delete</button></>)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default Backups;
