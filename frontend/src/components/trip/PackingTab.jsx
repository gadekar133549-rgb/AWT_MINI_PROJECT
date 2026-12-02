import { useState } from 'react';
import { CheckSquare, PackagePlus, Pencil, Plus, Square, Trash2 } from 'lucide-react';
import api from '../../api/client';
import { PACKING_CATEGORIES } from '../../utils/formatters';

export default function PackingTab({ trip, canContribute, canEdit, onTripUpdated }) {
  const lists = trip.packingLists || [];
  const [newListTitle, setNewListTitle] = useState('');
  const [activeListId, setActiveListId] = useState(lists[0]?._id || '');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [category, setCategory] = useState('Clothing');
  const [notes, setNotes] = useState('');
  const [editingItemId, setEditingItemId] = useState(null);
  const [error, setError] = useState('');

  const selectedList = lists.find((l) => l._id === activeListId) || lists[0] || null;

  const handleCreateList = async (e) => {
    e.preventDefault();
    if (!newListTitle.trim()) return;
    setError('');
    try {
      const res = await api.post(`/trips/${trip._id}/packing-lists`, {
        title: newListTitle.trim(),
      });
      const updatedLists = res.data.trip.packingLists || [];
      onTripUpdated(res.data.trip);
      setNewListTitle('');
      setActiveListId(updatedLists[updatedLists.length - 1]?._id || '');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create list.');
    }
  };

  const handleDeleteList = async (listId) => {
    if (!window.confirm('Delete this packing list and all its items?')) return;
    const res = await api.delete(`/trips/${trip._id}/packing-lists/${listId}`);
    onTripUpdated(res.data.trip);
    setActiveListId(res.data.trip.packingLists?.[0]?._id || '');
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    if (!selectedList || !itemName.trim()) return;
    setError('');
    try {
      const payload = {
        name: itemName.trim(),
        quantity: Number(quantity) || 1,
        category,
        notes: notes.trim(),
      };
      const res = editingItemId
        ? await api.put(
            `/trips/${trip._id}/packing-lists/${selectedList._id}/items/${editingItemId}`,
            payload
          )
        : await api.post(`/trips/${trip._id}/packing-lists/${selectedList._id}/items`, payload);

      onTripUpdated(res.data.trip);
      setItemName('');
      setQuantity(1);
      setNotes('');
      setEditingItemId(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save item.');
    }
  };

  const handleTogglePacked = async (item) => {
    if (!selectedList || !canContribute) return;
    const res = await api.put(
      `/trips/${trip._id}/packing-lists/${selectedList._id}/items/${item._id}`,
      { packed: !item.packed }
    );
    onTripUpdated(res.data.trip);
  };

  const handleDeleteItem = async (itemId) => {
    if (!selectedList) return;
    const res = await api.delete(
      `/trips/${trip._id}/packing-lists/${selectedList._id}/items/${itemId}`
    );
    onTripUpdated(res.data.trip);
  };

  const startEditItem = (item) => {
    setEditingItemId(item._id);
    setItemName(item.name);
    setQuantity(item.quantity || 1);
    setCategory(item.category || 'Miscellaneous');
    setNotes(item.notes || '');
  };

  const totalItems = selectedList?.items?.length || 0;
  const packedCount = (selectedList?.items || []).filter((i) => i.packed).length;
  const progress = totalItems > 0 ? Math.round((packedCount / totalItems) * 100) : 0;

  const visibleItems = (selectedList?.items || []).filter(
    (item) => categoryFilter === 'All' || item.category === categoryFilter
  );

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <div className="list-stack" style={{ gap: 18 }}>
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Packing Lists</h3>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
            {lists.map((list) => (
              <button
                key={list._id}
                type="button"
                className={`btn btn-sm ${
                  selectedList?._id === list._id ? 'btn-primary' : 'btn-secondary'
                }`}
                onClick={() => setActiveListId(list._id)}
              >
                {list.title} ({list.items?.length || 0})
              </button>
            ))}
          </div>

          {canContribute && (
            <form onSubmit={handleCreateList} style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                value={newListTitle}
                onChange={(e) => setNewListTitle(e.target.value)}
                placeholder="New packing list (e.g. Trekking Gear)"
              />
              <button type="submit" className="btn btn-secondary">
                <PackagePlus size={15} />
                Create
              </button>
            </form>
          )}
        </div>

        {selectedList ? (
          <div className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">{selectedList.title}</h3>
                <span className="muted" style={{ fontSize: '0.84rem' }}>
                  {packedCount} of {totalItems} packed ({progress}%)
                </span>
              </div>
              {canEdit && lists.length > 1 && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => handleDeleteList(selectedList._id)}
                >
                  <Trash2 size={13} />
                  Delete List
                </button>
              )}
            </div>

            <div className="progress-track" style={{ marginBottom: 16 }}>
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
              {['All', ...PACKING_CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`btn btn-sm ${
                    categoryFilter === cat ? 'btn-primary' : 'btn-secondary'
                  }`}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            {visibleItems.length === 0 ? (
              <div className="empty-state">No items in this category yet.</div>
            ) : (
              <div className="list-stack">
                {visibleItems.map((item) => (
                  <div key={item._id} className="list-row">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        cursor: canContribute ? 'pointer' : 'default',
                        flex: 1,
                      }}
                      onClick={() => handleTogglePacked(item)}
                    >
                      {item.packed ? (
                        <CheckSquare size={18} color="#0d9488" />
                      ) : (
                        <Square size={18} color="#94a3b8" />
                      )}
                      <div>
                        <div
                          style={{
                            fontWeight: 600,
                            textDecoration: item.packed ? 'line-through' : 'none',
                            color: item.packed ? 'var(--text-muted)' : 'var(--text)',
                          }}
                        >
                          {item.name} {item.quantity > 1 ? `×${item.quantity}` : ''}
                        </div>
                        <div className="muted" style={{ fontSize: '0.78rem' }}>
                          {item.category}
                          {item.notes ? ` • ${item.notes}` : ''}
                        </div>
                      </div>
                    </div>

                    {canContribute && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => startEditItem(item)}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeleteItem(item._id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="card">
            <div className="empty-state">Create a packing list to start adding items.</div>
          </div>
        )}
      </div>

      {canContribute && selectedList ? (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              {editingItemId ? 'Edit Packing Item' : `Add Item to "${selectedList.title}"`}
            </h3>
          </div>

          <form className="form-stack" onSubmit={handleSaveItem}>
            {error && <div className="alert alert-error">{error}</div>}

            <div className="form-grid">
              <div className="form-field full">
                <label className="form-label">Item Name *</label>
                <input
                  className="input"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="e.g. Power Bank 20,000mAh"
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label">Category</label>
                <select
                  className="select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {PACKING_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label className="form-label">Quantity</label>
                <input
                  type="number"
                  min="1"
                  className="input"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>

              <div className="form-field full">
                <label className="form-label">Notes (Optional)</label>
                <input
                  className="input"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Carry-on bag only"
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              {editingItemId && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setEditingItemId(null);
                    setItemName('');
                    setQuantity(1);
                    setNotes('');
                  }}
                >
                  Cancel
                </button>
              )}
              <button type="submit" className="btn btn-primary">
                <Plus size={15} />
                {editingItemId ? 'Update Item' : 'Add Item'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            {selectedList
              ? 'Viewer role has read-only checklist access.'
              : 'Create a packing list first to add items.'}
          </p>
        </div>
      )}
    </div>
  );
}
