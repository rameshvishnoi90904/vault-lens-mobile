import React, { useState, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  FlatList,
  SafeAreaView,
  StatusBar,
  Platform,
} from 'react-native';
import { StatementExtractionResult, Transaction, TransactionCategory, TRANSACTION_CATEGORIES } from '../types/gemma';

interface TransactionListScreenProps {
  result: StatementExtractionResult;
  sourceName?: string;
  onBackToHome: () => void;
}

type FilterType = 'all' | 'debit' | 'credit';

const CATEGORY_COLORS: Record<string, { bg: string; text: string; icon: string }> = {
  Groceries: { bg: 'rgba(34, 197, 94, 0.15)', text: '#4ade80', icon: '🛒' },
  Dining: { bg: 'rgba(249, 115, 22, 0.15)', text: '#fb923c', icon: '🍽️' },
  Transport: { bg: 'rgba(56, 189, 248, 0.15)', text: '#38bdf8', icon: '🚗' },
  Shopping: { bg: 'rgba(168, 85, 247, 0.15)', text: '#c084fc', icon: '🛍️' },
  Bills: { bg: 'rgba(234, 179, 8, 0.15)', text: '#facc15', icon: '⚡' },
  Entertainment: { bg: 'rgba(236, 72, 153, 0.15)', text: '#f472b6', icon: '🎬' },
  Health: { bg: 'rgba(20, 184, 166, 0.15)', text: '#2dd4bf', icon: '💊' },
  Transfer: { bg: 'rgba(100, 116, 139, 0.2)', text: '#94a3b8', icon: '🔄' },
  Other: { bg: 'rgba(148, 163, 184, 0.15)', text: '#cbd5e1', icon: '🏷️' },
};

export function TransactionListScreen({
  result,
  sourceName,
  onBackToHome,
}: TransactionListScreenProps) {
  const [activeTypeFilter, setActiveTypeFilter] = useState<FilterType>('all');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Filter transactions
  const filteredTransactions = useMemo(() => {
    return result.transactions.filter((tx) => {
      // Type filter
      if (activeTypeFilter !== 'all' && tx.type !== activeTypeFilter) {
        return false;
      }
      // Category filter
      if (selectedCategory && tx.category !== selectedCategory) {
        return false;
      }
      return true;
    });
  }, [result.transactions, activeTypeFilter, selectedCategory]);

  // Unique categories found in this statement
  const presentCategories = useMemo(() => {
    const cats = new Set(result.transactions.map((tx) => tx.category));
    return Array.from(cats);
  }, [result.transactions]);

  // Render a single transaction item
  const renderTransactionItem = ({ item }: { item: Transaction }) => {
    const isCredit = item.type === 'credit';
    const catStyle = CATEGORY_COLORS[item.category] || CATEGORY_COLORS.Other;

    return (
      <View style={styles.transactionCard}>
        <View style={[styles.categoryIconBadge, { backgroundColor: catStyle.bg }]}>
          <Text style={styles.categoryIcon}>{catStyle.icon}</Text>
        </View>

        <View style={styles.transactionMain}>
          <Text style={styles.merchantTitle} numberOfLines={1}>
            {item.description}
          </Text>
          <View style={styles.subMetaRow}>
            <Text style={styles.dateText}>{item.date}</Text>
            <View style={[styles.categoryPill, { backgroundColor: catStyle.bg }]}>
              <Text style={[styles.categoryPillText, { color: catStyle.text }]}>
                {item.category}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.amountContainer}>
          <Text style={[styles.amountText, isCredit ? styles.creditAmount : styles.debitAmount]}>
            {isCredit ? '+' : '-'}${item.amount.toFixed(2)}
          </Text>
          <Text style={styles.typeLabel}>{isCredit ? 'CREDIT' : 'DEBIT'}</Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#090d16" />

      {/* Top Header Bar */}
      <View style={styles.navBar}>
        <TouchableOpacity style={styles.backButton} onPress={onBackToHome} activeOpacity={0.7}>
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>
        <View style={styles.navTitleContainer}>
          <Text style={styles.navTitle}>Extracted Statement</Text>
          {sourceName && (
            <Text style={styles.navSubTitle} numberOfLines={1}>
              {sourceName}
            </Text>
          )}
        </View>
        <View style={styles.speedBadge}>
          <Text style={styles.speedBadgeText}>{(result.processingTimeMs / 1000).toFixed(1)}s</Text>
        </View>
      </View>

      {/* Summary Metrics Banner */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryTopRow}>
          <View>
            <Text style={styles.summaryHeading}>STATEMENT SUMMARY</Text>
            <Text style={styles.netBalanceAmount}>${result.netTotal.toFixed(2)}</Text>
            <Text style={styles.netBalanceLabel}>Net Statement Balance</Text>
          </View>
          {result.reconciled !== undefined && (
            <View style={[styles.reconcileBadge, result.reconciled ? styles.reconciledTrue : styles.reconciledFalse]}>
              <Text style={styles.reconcileIcon}>{result.reconciled ? '✓' : 'ℹ️'}</Text>
              <Text style={styles.reconcileText}>
                {result.reconciled ? 'Reconciled' : 'Unverified Total'}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.summaryStatsGrid}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Total Debits</Text>
            <Text style={[styles.statValue, styles.debitAmount]}>${result.totalDebit.toFixed(2)}</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Total Credits</Text>
            <Text style={[styles.statValue, styles.creditAmount]}>${result.totalCredit.toFixed(2)}</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Transactions</Text>
            <Text style={styles.statValue}>{result.transactions.length}</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Unique Merchants</Text>
            <Text style={styles.statValue}>{result.uniqueMerchantsCount}</Text>
          </View>
        </View>
      </View>

      {/* Filter Chips Bar */}
      <View style={styles.filterSection}>
        {/* Type Filter Buttons */}
        <View style={styles.typeFilterRow}>
          <TouchableOpacity
            style={[styles.typeFilterBtn, activeTypeFilter === 'all' && styles.typeFilterActive]}
            onPress={() => setActiveTypeFilter('all')}
          >
            <Text style={[styles.typeFilterText, activeTypeFilter === 'all' && styles.typeFilterTextActive]}>
              All ({result.transactions.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.typeFilterBtn, activeTypeFilter === 'debit' && styles.typeFilterActive]}
            onPress={() => setActiveTypeFilter('debit')}
          >
            <Text style={[styles.typeFilterText, activeTypeFilter === 'debit' && styles.typeFilterTextActive]}>
              Debits
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.typeFilterBtn, activeTypeFilter === 'credit' && styles.typeFilterActive]}
            onPress={() => setActiveTypeFilter('credit')}
          >
            <Text style={[styles.typeFilterText, activeTypeFilter === 'credit' && styles.typeFilterTextActive]}>
              Credits
            </Text>
          </TouchableOpacity>
        </View>

        {/* Category Chips Horizontal Scroll */}
        {presentCategories.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryChipsScroll}
          >
            <TouchableOpacity
              style={[styles.categoryChip, selectedCategory === null && styles.categoryChipActive]}
              onPress={() => setSelectedCategory(null)}
            >
              <Text style={[styles.categoryChipText, selectedCategory === null && styles.categoryChipTextActive]}>
                All Categories
              </Text>
            </TouchableOpacity>

            {presentCategories.map((cat) => {
              const isSelected = selectedCategory === cat;
              const catMeta = CATEGORY_COLORS[cat] || CATEGORY_COLORS.Other;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[styles.categoryChip, isSelected && { backgroundColor: catMeta.bg, borderColor: catMeta.text }]}
                  onPress={() => setSelectedCategory(isSelected ? null : cat)}
                >
                  <Text style={styles.categoryChipText}>
                    {catMeta.icon} {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* Transaction List or Empty State */}
      {result.transactions.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📋</Text>
          <Text style={styles.emptyTitle}>No Transactions Found</Text>
          <Text style={styles.emptyDescription}>
            We could not extract any standard transaction rows from this document. The statement format may not be supported yet or the PDF may be a scanned image rather than text.
          </Text>
          <TouchableOpacity style={styles.uploadAnotherBtn} onPress={onBackToHome}>
            <Text style={styles.uploadAnotherBtnText}>Select Another Statement</Text>
          </TouchableOpacity>
        </View>
      ) : filteredTransactions.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>🔍</Text>
          <Text style={styles.emptyTitle}>No Matching Transactions</Text>
          <Text style={styles.emptyDescription}>
            No transactions match the selected filters. Try clearing your category or type filter.
          </Text>
          <TouchableOpacity
            style={styles.clearFilterBtn}
            onPress={() => {
              setActiveTypeFilter('all');
              setSelectedCategory(null);
            }}
          >
            <Text style={styles.clearFilterBtnText}>Reset Filters</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filteredTransactions}
          keyExtractor={(item, index) => `${item.date}-${item.description}-${item.amount}-${index}`}
          renderItem={renderTransactionItem}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090d16',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    marginTop: Platform.OS === 'android' ? 10 : 0,
  },
  backButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#1e293b',
    borderRadius: 8,
  },
  backButtonText: {
    color: '#38bdf8',
    fontSize: 13,
    fontWeight: '700',
  },
  navTitleContainer: {
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 8,
  },
  navTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#f8fafc',
  },
  navSubTitle: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 1,
  },
  speedBadge: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  speedBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#38bdf8',
  },
  summaryCard: {
    backgroundColor: '#131b2e',
    margin: 16,
    marginBottom: 8,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  summaryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  summaryHeading: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748b',
    letterSpacing: 0.8,
  },
  netBalanceAmount: {
    fontSize: 24,
    fontWeight: '800',
    color: '#f8fafc',
    marginTop: 2,
  },
  netBalanceLabel: {
    fontSize: 11,
    color: '#94a3b8',
  },
  reconcileBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  reconciledTrue: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: '#10b981',
  },
  reconciledFalse: {
    backgroundColor: 'rgba(148, 163, 184, 0.15)',
    borderColor: '#475569',
  },
  reconcileIcon: {
    fontSize: 10,
    marginRight: 4,
  },
  reconcileText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#e2e8f0',
  },
  summaryStatsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  statBox: {
    alignItems: 'center',
    flex: 1,
  },
  statDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#1e293b',
  },
  statLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
  },
  statValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#f1f5f9',
    marginTop: 2,
  },
  filterSection: {
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  typeFilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  typeFilterBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  typeFilterActive: {
    backgroundColor: '#0284c7',
    borderColor: '#38bdf8',
  },
  typeFilterText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
  },
  typeFilterTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  categoryChipsScroll: {
    paddingVertical: 2,
    gap: 8,
  },
  categoryChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    marginRight: 6,
  },
  categoryChipActive: {
    backgroundColor: '#334155',
    borderColor: '#38bdf8',
  },
  categoryChipText: {
    fontSize: 12,
    color: '#cbd5e1',
    fontWeight: '600',
  },
  categoryChipTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingBottom: 30,
  },
  transactionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#131b2e',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  categoryIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  categoryIcon: {
    fontSize: 18,
  },
  transactionMain: {
    flex: 1,
  },
  merchantTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#f8fafc',
  },
  subMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 8,
  },
  dateText: {
    fontSize: 11,
    color: '#64748b',
  },
  categoryPill: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
  },
  categoryPillText: {
    fontSize: 10,
    fontWeight: '700',
  },
  amountContainer: {
    alignItems: 'flex-end',
    marginLeft: 8,
  },
  amountText: {
    fontSize: 15,
    fontWeight: '800',
  },
  debitAmount: {
    color: '#f87171',
  },
  creditAmount: {
    color: '#34d399',
  },
  typeLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748b',
    marginTop: 1,
    letterSpacing: 0.5,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    marginTop: 40,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyDescription: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  uploadAnotherBtn: {
    backgroundColor: '#0284c7',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  uploadAnotherBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  clearFilterBtn: {
    backgroundColor: '#1e293b',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#38bdf8',
  },
  clearFilterBtnText: {
    color: '#38bdf8',
    fontSize: 13,
    fontWeight: '700',
  },
});
