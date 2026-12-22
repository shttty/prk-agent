import { Actions, DockLocation, TabNode, TabSetNode, type Action, type Model } from "flexlayout-react";

/** A same-axis split borrows half the destination, not half the origin. Return the live share only
 * when that tab goes straight back and the lender still shares this row. Per-tab loans allow
 * interleaved splits. Orthogonal splits get their own row, which FlexLayout collapses itself. */
export function returnWeight(model: Model) {
  const loans = new WeakMap<TabNode, { origin: TabSetNode; lender: TabSetNode }>();
  return (action: Action) => {
    if (action.type !== Actions.MOVE_NODE) return action;
    const { fromNode, toNode, location } = action.data;
    const tab = model.getNodeById(fromNode);
    if (!(tab instanceof TabNode)) return action;
    const group = tab.getParent();
    const target = model.getNodeById(toNode);
    const loan = loans.get(tab);
    loans.delete(tab);
    if (!(group instanceof TabSetNode && target instanceof TabSetNode)) return action;
    const side = DockLocation.values.get(location);
    if (side !== DockLocation.CENTER) {
      if (group.getChildren().length > 1 && target.getParent()?.getOrientation() === side?.getOrientation()) {
        loans.set(tab, { origin: group, lender: target });
      }
    } else if (loan?.origin === target && group.getChildren().length === 1 && loan.lender !== group &&
      model.getNodeById(loan.lender.getId()) === loan.lender && loan.lender.getParent() === group.getParent()) {
      const weight = loan.lender.getWeight() + group.getWeight();
      return Actions.group([action, Actions.updateNodeAttributes(loan.lender.getId(), { weight })]);
    }
    return action;
  };
}
