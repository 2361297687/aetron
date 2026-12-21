export const items = [
  { id: 'tunic', slot: 'top', type: '上衣', name: '暖阳短衫' },
  { id: 'shorts', slot: 'bottom', type: '下衣', name: '远行短裤' },
  { id: 'knife', slot: 'weapon', type: '武器', name: '小刀' },
]
export const capacity = 12

// Each starter item has one reserved bag cell. Equipping it frees that cell.
export function inventory(saved = {}) {
  const slots = {}
  for (const { id, slot } of items) slots[slot] = saved?.[slot] === id ? id : null
  const wearing = (item) => slots[item.slot] === item.id
  function toggle(item) {
    slots[item.slot] = wearing(item) ? null : item.id
  }
  return {
    wearing,
    toggle,
    get equipped() {
      return { ...slots }
    },
    get bag() {
      return Array.from({ length: capacity }, (_, i) =>
        items[i] && !wearing(items[i]) ? items[i] : null,
      )
    },
  }
}
