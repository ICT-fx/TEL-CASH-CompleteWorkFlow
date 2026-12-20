// Pose orders.shipped_at = expédition effective (n° transporteur réel connu).
// Ne remplace jamais une date déjà posée (régénération de bordereau, double
// synchro). Ne fait jamais échouer l'appelant : sans la migration 046, la
// colonne n'existe pas encore et l'erreur est seulement journalisée.
export async function markShipped(db: { from: (t: string) => any }, orderId: string, at = new Date()): Promise<void> {
  try {
    const { error } = await db.from('orders').update({ shipped_at: at.toISOString() }).eq('id', orderId).is('shipped_at', null);
    if (error) console.warn('[shipped_at] non enregistré :', error.message);
  } catch (e: any) {
    console.warn('[shipped_at] non enregistré :', e?.message);
  }
}
