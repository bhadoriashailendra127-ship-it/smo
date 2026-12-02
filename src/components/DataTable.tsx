import ArrowDownward from '@mui/icons-material/ArrowDownward';
import ArrowUpward from '@mui/icons-material/ArrowUpward';
import SearchIcon from '@mui/icons-material/Search';
import { Box, InputAdornment, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useMemo, useState, type ReactNode } from 'react';
import { EmptyState, Loading } from './ui';

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  /** Plain value used for search and sorting. Defaults to row[key]. */
  value?: (row: T) => string | number | boolean | null | undefined;
  sortable?: boolean;
  width?: number | string;
  align?: 'left' | 'right' | 'center';
  mono?: boolean;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  onRowClick,
  searchable = true,
  searchPlaceholder = 'Search...',
  toolbar,
  loading,
  empty,
  pageSize = 10,
  dense = true,
  defaultSort,
  selectedKey,
  maxHeight,
}: {
  rows: T[] | null | undefined;
  columns: Array<Column<T>>;
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  toolbar?: ReactNode;
  loading?: boolean;
  empty?: { title: string; hint?: string; action?: ReactNode };
  pageSize?: number;
  dense?: boolean;
  defaultSort?: { key: string; dir: 'asc' | 'desc' };
  selectedKey?: string | null;
  maxHeight?: number | string;
}) {
  const theme = useTheme();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState(defaultSort ?? null);
  const [page, setPage] = useState(0);
  const [rpp, setRpp] = useState(pageSize);

  const valueOf = (c: Column<T>, r: T) => (c.value ? c.value(r) : (r as any)?.[c.key]);

  const filtered = useMemo(() => {
    const all = rows ?? [];
    const term = q.trim().toLowerCase();
    if (!term) return all;
    return all.filter((r) => columns.some((c) => String(valueOf(c, r) ?? '').toLowerCase().includes(term)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, q, columns]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const c = columns.find((x) => x.key === sort.key);
    if (!c) return filtered;
    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const va = valueOf(c, a);
      const vb = valueOf(c, b);
      if (va === vb) return 0;
      if (va === null || va === undefined) return 1;
      if (vb === null || vb === undefined) return -1;
      return (typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), undefined, { numeric: true })) * dir;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, sort, columns]);

  const pageRows = sorted.slice(page * rpp, page * rpp + rpp);
  const total = sorted.length;

  return (
    <Box>
      {(searchable || toolbar) && (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} justifyContent="space-between" sx={{ mb: 1.5 }}>
          {searchable ? (
            <TextField
              size="small"
              placeholder={searchPlaceholder}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(0);
              }}
              InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }}
              sx={{ minWidth: { sm: 280 } }}
              inputProps={{ 'aria-label': 'Search table' }}
            />
          ) : <span />}
          {toolbar && <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>{toolbar}</Stack>}
        </Stack>
      )}
      {loading && !rows ? (
        <Loading rows={4} />
      ) : (
        <TableContainer sx={{ border: `1px solid ${theme.palette.divider}`, borderRadius: 2.5, maxHeight }}>
          <Table size={dense ? 'small' : 'medium'} stickyHeader>
            <TableHead>
              <TableRow>
                {columns.map((c) => {
                  const active = sort?.key === c.key;
                  const sortable = c.sortable !== false;
                  return (
                    <TableCell
                      key={c.key}
                      align={c.align}
                      sx={{ width: c.width, cursor: sortable ? 'pointer' : 'default', userSelect: 'none' }}
                      onClick={() => sortable && setSort(active && sort?.dir === 'asc' ? { key: c.key, dir: 'desc' } : { key: c.key, dir: 'asc' })}
                      aria-sort={active ? (sort?.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    >
                      <Stack direction="row" alignItems="center" spacing={0.25} justifyContent={c.align === 'right' ? 'flex-end' : 'flex-start'}>
                        <span>{c.header}</span>
                        {active && (sort?.dir === 'asc' ? <ArrowUpward sx={{ fontSize: 13 }} /> : <ArrowDownward sx={{ fontSize: 13 }} />)}
                      </Stack>
                    </TableCell>
                  );
                })}
              </TableRow>
            </TableHead>
            <TableBody>
              {pageRows.map((r) => {
                const k = rowKey(r);
                return (
                  <TableRow
                    key={k}
                    hover
                    selected={selectedKey === k}
                    onClick={onRowClick ? () => onRowClick(r) : undefined}
                    sx={{ cursor: onRowClick ? 'pointer' : 'default', '&:last-child td': { borderBottom: 0 }, '&.Mui-selected': { bgcolor: alpha(theme.palette.primary.main, 0.08) } }}
                  >
                    {columns.map((c) => (
                      <TableCell key={c.key} align={c.align} sx={{ fontFamily: c.mono ? 'ui-monospace, Menlo, monospace' : undefined, fontSize: c.mono ? 12.5 : undefined, maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {c.render ? c.render(r) : String(valueOf(c, r) ?? '-')}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })}
              {!pageRows.length && (
                <TableRow>
                  <TableCell colSpan={columns.length} sx={{ borderBottom: 0 }}>
                    {q ? <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>No rows match "{q}".</Typography> : <EmptyState title={empty?.title ?? 'Nothing here yet'} hint={empty?.hint} action={empty?.action} />}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {total > 10 && (
        <TablePagination component="div" count={total} page={page} onPageChange={(_, p) => setPage(p)} rowsPerPage={rpp} onRowsPerPageChange={(e) => { setRpp(Number(e.target.value)); setPage(0); }} rowsPerPageOptions={[10, 25, 50, 100]} />
      )}
    </Box>
  );
}
