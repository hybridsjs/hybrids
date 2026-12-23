const metaMap = new WeakMap();
export function getMeta(key) {
  let value = metaMap.get(key);
  if (value) return value;

  metaMap.set(key, (value = {}));
  return value;
}

export function getTemplateEnd(node) {
  let meta;

  while (node && (meta = getMeta(node)) && meta.endNode) {
    node = meta.endNode;
  }

  return node;
}

export function removeTemplate(target) {
  if (target.nodeType === globalThis.Node.TEXT_NODE) {
    const data = metaMap.get(target);

    if (data) {
      if (data.styleEl) data.styleEl.remove();

      const endNode = getTemplateEnd(data.endNode);
      let node = data.startNode;

      while (node) {
        // The style element of a nested template might be placed after its content
        // (elements are skipped, as they own styles of their light DOM content)
        if (node.nodeType === globalThis.Node.TEXT_NODE) {
          metaMap.get(node)?.styleEl?.remove();
        }

        const nextSibling = node !== endNode && node.nextSibling;
        node.parentNode.removeChild(node);
        node = nextSibling;
      }

      metaMap.set(target, {});
    }
  } else {
    let child = target.childNodes[0];
    while (child) {
      target.removeChild(child);
      child = target.childNodes[0];
    }

    metaMap.set(target, {});
  }
}

export function isWritable(target, key) {
  if (key in target) {
    for (let proto = target; proto; proto = Object.getPrototypeOf(proto)) {
      const desc = Object.getOwnPropertyDescriptor(proto, key);
      if (desc) return !!(desc.writable || desc.set);
    }
  }

  return false;
}

const TIMESTAMP = Date.now();
export const getPlaceholder = (id = 0) => `H-${TIMESTAMP}-${id}`;
