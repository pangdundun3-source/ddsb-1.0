import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Building2,
  Users,
  X,
  UserCheck,
  CheckSquare,
  Square,
  Search,
  Tag,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import {
  NOTICE_ORG_TREE,
  NOTICE_GROUPS,
  filterOrgTree,
  findOrgNodeByName,
  getPersonnelByIds,
  getPersonnelByOrg,
  getPersonnelByOrgSubtree,
  getPersonnelByGroup,
  getPersonnelIdsByConditions,
  getOrgsFromPersonnelIds,
  type NoticeOrgTreeNode
} from '../data/noticeRecipients';

interface NoticeRecipientSelectorProps {
  targetOrgs: string[];
  targetPersonnelIds: string[];
  onChange: (targetOrgs: string[], targetPersonnelIds: string[]) => void;
  primaryPersonnelIds?: string[];
  onPrimaryChange?: (primaryIds: string[]) => void;
}

const inferInitialOrgIds = (targetOrgs: string[], targetPersonnelIds: string[]) => {
  const ids = new Set<string>();
  const personnelSet = new Set(targetPersonnelIds);

  targetOrgs.forEach((orgName) => {
    const node = findOrgNodeByName(NOTICE_ORG_TREE, orgName);
    if (node) ids.add(node.id);
  });

  // 编辑回填：若整组人员都在名单中，也视为该组织条件已选
  const walk = (nodes: NoticeOrgTreeNode[]) => {
    nodes.forEach((node) => {
      const members = getPersonnelByOrgSubtree(node);
      if (members.length > 0 && members.every((m) => personnelSet.has(m.id))) {
        ids.add(node.id);
      }
      if (node.children?.length) walk(node.children);
    });
  };
  if (targetPersonnelIds.length > 0) walk(NOTICE_ORG_TREE);

  return ids;
};

const inferInitialGroupNames = (targetPersonnelIds: string[]) => {
  const names = new Set<string>();
  const personnelSet = new Set(targetPersonnelIds);
  NOTICE_GROUPS.forEach((group) => {
    const members = getPersonnelByGroup(group.name);
    if (members.length > 0 && members.every((m) => personnelSet.has(m.id))) {
      names.add(group.name);
    }
  });
  return names;
};

export const NoticeRecipientSelector: React.FC<NoticeRecipientSelectorProps> = ({
  targetOrgs,
  targetPersonnelIds,
  onChange,
  primaryPersonnelIds = [],
  onPrimaryChange
}) => {
  const [orgKeyword, setOrgKeyword] = useState('');
  const [groupKeyword, setGroupKeyword] = useState('');
  const [selectedKeyword, setSelectedKeyword] = useState('');
  const [collapsedOrgIds, setCollapsedOrgIds] = useState<Set<string>>(new Set());

  /** 左侧条件：组织节点 / 群组（与右侧排除解耦） */
  const [selectedOrgIds, setSelectedOrgIds] = useState<Set<string>>(() =>
    inferInitialOrgIds(targetOrgs, targetPersonnelIds)
  );
  const [selectedGroupNames, setSelectedGroupNames] = useState<Set<string>>(() =>
    inferInitialGroupNames(targetPersonnelIds)
  );
  /** 右侧移除的人员：条件仍保留，仅从明细中排除 */
  const [excludedIds, setExcludedIds] = useState<Set<string>>(() => {
    const fromConditions = new Set(
      getPersonnelIdsByConditions(
        inferInitialOrgIds(targetOrgs, targetPersonnelIds),
        inferInitialGroupNames(targetPersonnelIds)
      )
    );
    const current = new Set(targetPersonnelIds);
    const excluded = new Set<string>();
    fromConditions.forEach((id) => {
      if (!current.has(id)) excluded.add(id);
    });
    return excluded;
  });

  /** 不在当前条件并集内、但名单里已有的人（编辑回填 / 历史数据） */
  const [extraIds, setExtraIds] = useState<Set<string>>(() => {
    const fromConditions = new Set(
      getPersonnelIdsByConditions(
        inferInitialOrgIds(targetOrgs, targetPersonnelIds),
        inferInitialGroupNames(targetPersonnelIds)
      )
    );
    const extra = new Set<string>();
    targetPersonnelIds.forEach((id) => {
      if (!fromConditions.has(id)) extra.add(id);
    });
    return extra;
  });

  const onChangeRef = useRef(onChange);
  const onPrimaryChangeRef = useRef(onPrimaryChange);
  const primaryRef = useRef(primaryPersonnelIds);
  onChangeRef.current = onChange;
  onPrimaryChangeRef.current = onPrimaryChange;
  primaryRef.current = primaryPersonnelIds;

  const conditionPersonnelIds = useMemo(
    () => getPersonnelIdsByConditions(selectedOrgIds, selectedGroupNames),
    [selectedOrgIds, selectedGroupNames]
  );

  const effectivePersonnelIds = useMemo(() => {
    const ids = new Set<string>();
    conditionPersonnelIds.forEach((id) => {
      if (!excludedIds.has(id)) ids.add(id);
    });
    extraIds.forEach((id) => ids.add(id));
    return Array.from(ids);
  }, [conditionPersonnelIds, excludedIds, extraIds]);

  // 条件 / 排除变更后同步到父级
  useEffect(() => {
    const nextOrgs = getOrgsFromPersonnelIds(effectivePersonnelIds);
    const sameIds =
      effectivePersonnelIds.length === targetPersonnelIds.length &&
      effectivePersonnelIds.every((id) => targetPersonnelIds.includes(id));
    const sameOrgs =
      nextOrgs.length === targetOrgs.length && nextOrgs.every((o) => targetOrgs.includes(o));
    if (sameIds && sameOrgs) return;

    onChangeRef.current(nextOrgs, effectivePersonnelIds);
    if (onPrimaryChangeRef.current) {
      onPrimaryChangeRef.current(primaryRef.current.filter((id) => effectivePersonnelIds.includes(id)));
    }
    // 仅在本地条件推导结果变化时同步；避免跟 props 互相打架
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectivePersonnelIds]);

  const selectedPersonnelList = useMemo(
    () => getPersonnelByIds(effectivePersonnelIds),
    [effectivePersonnelIds]
  );

  const commitConditions = (
    nextOrgIds: Set<string>,
    nextGroupNames: Set<string>,
    nextExcluded: Set<string>
  ) => {
    setSelectedOrgIds(nextOrgIds);
    setSelectedGroupNames(nextGroupNames);
    // 清理已不在条件并集中的排除项
    const stillRelevant = new Set(getPersonnelIdsByConditions(nextOrgIds, nextGroupNames));
    const cleanedExcluded = new Set<string>();
    nextExcluded.forEach((id) => {
      if (stillRelevant.has(id)) cleanedExcluded.add(id);
    });
    setExcludedIds(cleanedExcluded);
  };

  const handleToggleOrgNode = (node: NoticeOrgTreeNode) => {
    const nextOrgIds = new Set(selectedOrgIds);
    const nextExcluded = new Set(excludedIds);

    if (nextOrgIds.has(node.id)) {
      nextOrgIds.delete(node.id);
    } else {
      nextOrgIds.add(node.id);
      // 重新勾选条件时，恢复该条件下被排除的人
      getPersonnelByOrgSubtree(node).forEach((p) => nextExcluded.delete(p.id));
    }

    commitConditions(nextOrgIds, selectedGroupNames, nextExcluded);
  };

  const handleToggleGroup = (groupName: string) => {
    const nextGroupNames = new Set(selectedGroupNames);
    const nextExcluded = new Set(excludedIds);

    if (nextGroupNames.has(groupName)) {
      nextGroupNames.delete(groupName);
    } else {
      nextGroupNames.add(groupName);
      getPersonnelByGroup(groupName).forEach((p) => nextExcluded.delete(p.id));
    }

    commitConditions(selectedOrgIds, nextGroupNames, nextExcluded);
  };

  const handleRemoveSinglePerson = (personId: string) => {
    if (conditionPersonnelIds.includes(personId)) {
      setExcludedIds((prev) => {
        const next = new Set(prev);
        next.add(personId);
        return next;
      });
    }
    setExtraIds((prev) => {
      if (!prev.has(personId)) return prev;
      const next = new Set(prev);
      next.delete(personId);
      return next;
    });
  };

  const handleClearAll = () => {
    setSelectedOrgIds(new Set());
    setSelectedGroupNames(new Set());
    setExcludedIds(new Set());
    setExtraIds(new Set());
    onChange([], []);
    if (onPrimaryChange) onPrimaryChange([]);
  };

  const toggleOrgCollapse = (nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCollapsedOrgIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  };

  const filteredOrgTree = useMemo(
    () => filterOrgTree(NOTICE_ORG_TREE, orgKeyword),
    [orgKeyword]
  );

  const filteredGroups = useMemo(() => {
    if (!groupKeyword.trim()) return NOTICE_GROUPS;
    const q = groupKeyword.toLowerCase();
    return NOTICE_GROUPS.filter(
      (grp) =>
        grp.name.toLowerCase().includes(q) ||
        grp.description.toLowerCase().includes(q) ||
        grp.tag.toLowerCase().includes(q)
    );
  }, [groupKeyword]);

  const filteredSelectedList = useMemo(() => {
    if (!selectedKeyword.trim()) return selectedPersonnelList;
    const q = selectedKeyword.toLowerCase();
    return selectedPersonnelList.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.org.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q) ||
        p.phone.includes(q) ||
        p.groups.some((g) => g.toLowerCase().includes(q))
    );
  }, [selectedPersonnelList, selectedKeyword]);

  const renderOrgTreeNode = (node: NoticeOrgTreeNode, depth: number): React.ReactNode => {
    const children = node.children || [];
    const hasChildren = children.length > 0;
    const isCollapsed = collapsedOrgIds.has(node.id);
    const directMembers = getPersonnelByOrg(node.name);
    const isSelected = selectedOrgIds.has(node.id);

    return (
      <div key={node.id}>
        <div
          onClick={() => handleToggleOrgNode(node)}
          className={`flex items-center justify-between gap-1.5 py-1.5 pr-2 rounded-lg cursor-pointer select-none transition-all ${
            isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
          }`}
          style={{ paddingLeft: 4 + depth * 14 }}
        >
          <div className="flex items-center space-x-1 min-w-0 flex-1">
            {hasChildren ? (
              <button
                type="button"
                onClick={(e) => toggleOrgCollapse(node.id, e)}
                className="w-4 h-4 flex items-center justify-center text-slate-400 hover:text-slate-600 shrink-0 cursor-pointer"
                title={isCollapsed ? '展开' : '收起'}
              >
                {isCollapsed ? (
                  <ChevronRight className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            ) : (
              <span className="w-4 shrink-0" />
            )}
            <span className="shrink-0">
              {isSelected ? (
                <CheckSquare className="w-3.5 h-3.5 text-[#1E5ABB]" />
              ) : (
                <Square className="w-3.5 h-3.5 text-slate-300" />
              )}
            </span>
            <span
              className={`text-[11px] truncate ${
                isSelected ? 'font-bold text-slate-900' : 'text-slate-700'
              }`}
            >
              {node.name}
            </span>
          </div>
          <span
            className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full shrink-0 ${
              isSelected
                ? 'bg-emerald-100 text-emerald-700 font-bold'
                : 'bg-emerald-50 text-emerald-600'
            }`}
          >
            {directMembers.length}人
          </span>
        </div>
        {hasChildren && !isCollapsed && children.map((child) => renderOrgTreeNode(child, depth + 1))}
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-5 gap-4 items-stretch">
      {/* 左侧：组织节点 + 人员群组合并为一张卡片 */}
      <div className="xl:col-span-2 bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col min-h-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 min-h-0 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
          {/* 组织节点 */}
          <div className="flex flex-col min-h-0 space-y-3 sm:pr-4">
            <div className="flex items-center space-x-2 shrink-0">
              <Building2 className="w-4 h-4 text-[#1E5ABB]" />
              <h3 className="text-xs font-bold text-slate-800">组织节点</h3>
            </div>

            <div className="relative shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={orgKeyword}
                onChange={(e) => setOrgKeyword(e.target.value)}
                placeholder="按组织节点名称搜索"
                className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E5ABB]/20 focus:border-[#1E5ABB]"
              />
            </div>

            <div className="flex-1 min-h-[240px] max-h-[380px] overflow-y-auto pr-0.5">
              {filteredOrgTree.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">无匹配的组织节点</div>
              ) : (
                filteredOrgTree.map((node) => renderOrgTreeNode(node, 0))
              )}
            </div>
          </div>

          {/* 人员群组 */}
          <div className="flex flex-col min-h-0 space-y-3 pt-4 sm:pt-0 sm:pl-4">
            <div className="flex items-center space-x-2 shrink-0">
              <Tag className="w-4 h-4 text-rose-500" />
              <h3 className="text-xs font-bold text-slate-800">人员群组</h3>
            </div>

            <div className="relative shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={groupKeyword}
                onChange={(e) => setGroupKeyword(e.target.value)}
                placeholder="按群组名称搜索"
                className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E5ABB]/20 focus:border-[#1E5ABB]"
              />
            </div>

            <div className="flex-1 min-h-[240px] max-h-[380px] overflow-y-auto space-y-1.5 pr-0.5">
              {filteredGroups.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">无匹配的群组</div>
              ) : (
                filteredGroups.map((group) => {
                  const members = getPersonnelByGroup(group.name);
                  const isSelected = selectedGroupNames.has(group.name);

                  return (
                    <div
                      key={group.id}
                      onClick={() => handleToggleGroup(group.name)}
                      className={`flex items-center justify-between gap-2 p-2 rounded-xl border cursor-pointer select-none transition-all ${
                        isSelected
                          ? 'bg-indigo-50/60 border-indigo-200/90'
                          : 'bg-slate-50/60 hover:bg-slate-50 border-slate-200/60'
                      }`}
                    >
                      <div className="flex items-center space-x-2 min-w-0 flex-1">
                        <span className="shrink-0">
                          {isSelected ? (
                            <CheckSquare className="w-3.5 h-3.5 text-indigo-600" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-slate-300" />
                          )}
                        </span>
                        <span
                          className={`text-[11px] truncate ${
                            isSelected ? 'font-bold text-slate-900' : 'text-slate-700'
                          }`}
                        >
                          {group.name}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full shrink-0 ${
                          isSelected
                            ? 'bg-indigo-100 text-indigo-700 font-bold'
                            : 'bg-purple-50 text-purple-600'
                        }`}
                      >
                        {members.length}人
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 右侧：已选人员明细 */}
      <div className="xl:col-span-3 bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex flex-col min-h-0 space-y-3">
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center space-x-2 min-w-0">
            <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <h3 className="text-xs font-bold text-slate-800 whitespace-nowrap">已选人员明细</h3>
            <span className="text-[11px] text-slate-500 whitespace-nowrap">
              已选中：
              <strong className="text-[#1E5ABB] font-bold">{effectivePersonnelIds.length}</strong> 人
            </span>
          </div>
          <button
            type="button"
            onClick={handleClearAll}
            className="text-[11px] text-slate-400 hover:text-rose-600 cursor-pointer transition-colors shrink-0"
          >
            清空
          </button>
        </div>

        <div className="relative shrink-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={selectedKeyword}
            onChange={(e) => setSelectedKeyword(e.target.value)}
            placeholder="搜索姓名、手机号"
            className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1E5ABB]/20 focus:border-[#1E5ABB]"
          />
        </div>

        <div className="flex-1 min-h-[280px] max-h-[420px] overflow-auto border border-slate-100 rounded-xl">
          {effectivePersonnelIds.length === 0 ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center text-slate-400 space-y-2 px-4">
              <Users className="w-7 h-7 text-slate-300" />
              <p className="text-xs font-medium text-slate-600">暂无选中的接收人员</p>
              <p className="text-[11px] text-slate-400">请在左侧勾选组织节点或群组</p>
            </div>
          ) : filteredSelectedList.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">未找到匹配人员</div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[440px]">
              <thead className="sticky top-0 bg-slate-50 z-10">
                <tr className="text-[10px] text-slate-500 border-b border-slate-100">
                  <th className="w-12 px-3 py-2.5 font-medium whitespace-nowrap">序号</th>
                  <th className="px-2 py-2.5 font-medium">人员信息</th>
                  <th className="px-2 py-2.5 font-medium">所属组织</th>
                  <th className="px-2 py-2.5 font-medium">所属群组</th>
                  <th className="w-10 px-2 py-2.5 font-medium" />
                </tr>
              </thead>
              <tbody>
                {filteredSelectedList.map((person, index) => (
                  <tr
                    key={person.id}
                    className="border-b border-slate-50 text-[11px] transition-colors hover:bg-slate-50/80"
                  >
                    <td className="px-3 py-2.5 text-slate-400 font-mono whitespace-nowrap">{index + 1}</td>
                    <td className="px-2 py-2.5">
                      <div className="flex items-center space-x-2 min-w-0">
                        <div className="w-6 h-6 rounded-full bg-blue-100 text-[#1E5ABB] font-bold text-[10px] flex items-center justify-center shrink-0">
                          {person.name.slice(0, 1)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 truncate">{person.name}</div>
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5">{person.phone}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-2 py-2.5 text-slate-600 truncate max-w-[120px]">{person.org}</td>
                    <td className="px-2 py-2.5 text-slate-500 truncate max-w-[120px]">
                      {person.groups.length > 0 ? person.groups.join(' / ') : '—'}
                    </td>
                    <td className="px-2 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleRemoveSinglePerson(person.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                        title="从明细中排除此人（左侧条件仍保留）"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

      </div>
    </div>
  );
};
