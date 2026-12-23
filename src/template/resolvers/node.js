import { removeTemplate, getMeta } from "../utils.js";

const targetMap = new WeakMap();

export default function resolveNode(host, target, value) {
  const lastTarget = targetMap.get(value);

  if (lastTarget && lastTarget !== target) {
    const lastMeta = getMeta(lastTarget);
    if (lastMeta.startNode === value) {
      lastMeta.startNode = lastMeta.endNode = undefined;
    }
  }

  removeTemplate(target);

  const meta = getMeta(target);
  meta.startNode = meta.endNode = value;
  targetMap.set(value, target);

  target.parentNode.insertBefore(value, target.nextSibling);
}
