export function mapMaterial(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category || "Lainnya",
    stock: Number(row.quantity) || 0,
    minStock: Number(row.minimum_stock) || 0,
    unit: row.unit,
    buyPrice: Number(row.purchase_price) || 0,
    updatedAt: row.updated_at,
  };
}

export function mapMovement(row) {
  return {
    id: row.id,
    type: row.movement_type,
    direction: row.direction,
    quantity: Number(row.quantity) || 0,
    notes: row.notes || "",
    referenceId: row.reference_id,
    createdAt: row.created_at,
  };
}
