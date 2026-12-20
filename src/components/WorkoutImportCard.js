import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT_DISPLAY, TABULAR_NUMS, THEME, withAlpha } from '../../theme';
import { parseWorkoutImport } from '../utils/workoutImporter';

const MODAL_SHADOW = Platform.select({
  web: { boxShadow: '0 14px 36px rgba(0,0,0,0.52)' },
  default: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 8,
  },
});

const buildStyles = () =>
  StyleSheet.create({
    card: {
      backgroundColor: THEME.surface,
      borderRadius: 16,
      padding: 16,
      marginBottom: 14,
      borderWidth: 1,
      borderColor: THEME.border,
    },
    between: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    cardTitle: {
      color: THEME.text,
      fontFamily: FONT_DISPLAY,
      fontSize: 16,
      fontWeight: '800',
      letterSpacing: -0.2,
    },
    sourcePill: {
      backgroundColor: THEME.surfaceLight,
      borderWidth: 1,
      borderColor: THEME.borderStrong,
      borderRadius: 999,
      paddingHorizontal: 9,
      paddingVertical: 3,
    },
    sourcePillText: {
      color: THEME.textMuted,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.5,
    },
    muted: {
      color: THEME.textMuted,
      fontSize: 12,
      lineHeight: 18,
    },
    primaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: THEME.accent,
      borderRadius: 12,
      paddingVertical: 12,
      paddingHorizontal: 16,
      marginTop: 12,
    },
    primaryBtnText: {
      color: '#FFF',
      fontSize: 14,
      fontWeight: '800',
      marginLeft: 7,
    },
    toastSuccess: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      backgroundColor: withAlpha(THEME.success, 0.12),
      borderWidth: 1,
      borderColor: withAlpha(THEME.success, 0.35),
      borderRadius: 11,
      padding: 10,
      marginTop: 12,
    },
    toastSuccessText: {
      color: THEME.success,
      fontSize: 12,
      fontWeight: '700',
      flex: 1,
      marginLeft: 8,
      lineHeight: 17,
    },
    // Modal
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(5, 6, 10, 0.88)',
      justifyContent: 'center',
      padding: 12,
    },
    sheet: {
      backgroundColor: THEME.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: THEME.borderStrong,
      maxHeight: '90%',
      width: '100%',
      maxWidth: 540,
      alignSelf: 'center',
      overflow: 'hidden',
      ...MODAL_SHADOW,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingTop: 16,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: THEME.border,
    },
    modalTitle: {
      color: THEME.text,
      fontFamily: FONT_DISPLAY,
      fontSize: 18,
      fontWeight: '800',
      letterSpacing: -0.2,
    },
    modalSub: {
      color: THEME.textMuted,
      fontSize: 12,
      marginTop: 2,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: THEME.surfaceLight,
      borderWidth: 1,
      borderColor: THEME.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dropzone: {
      backgroundColor: THEME.surfaceLight,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: THEME.borderStrong,
      borderRadius: 16,
      paddingVertical: 28,
      paddingHorizontal: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dropzoneActive: {
      borderColor: THEME.accent,
      backgroundColor: THEME.accentMuted,
    },
    dropIconWrap: {
      width: 52,
      height: 52,
      borderRadius: 15,
      backgroundColor: THEME.accentMuted,
      borderWidth: 1,
      borderColor: withAlpha(THEME.accent, 0.4),
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },
    dropTitle: {
      color: THEME.text,
      fontFamily: FONT_DISPLAY,
      fontSize: 15,
      fontWeight: '800',
      textAlign: 'center',
    },
    dropHint: {
      color: THEME.textMuted,
      fontSize: 12,
      textAlign: 'center',
      marginTop: 5,
    },
    warningBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      backgroundColor: withAlpha(THEME.warning, 0.1),
      borderWidth: 1,
      borderColor: withAlpha(THEME.warning, 0.32),
      borderRadius: 12,
      padding: 12,
      marginTop: 12,
    },
    warningText: {
      color: '#FCD34D',
      fontSize: 12,
      lineHeight: 17,
      flex: 1,
      marginLeft: 9,
      fontWeight: '600',
    },
    errorBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      backgroundColor: withAlpha(THEME.danger, 0.12),
      borderWidth: 1,
      borderColor: withAlpha(THEME.danger, 0.38),
      borderRadius: 12,
      padding: 12,
      marginTop: 12,
    },
    errorText: {
      color: '#FCA5A5',
      fontSize: 12,
      lineHeight: 17,
      flex: 1,
      marginLeft: 9,
      fontWeight: '600',
    },
    previewBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: THEME.surfaceLight,
      borderWidth: 1,
      borderColor: THEME.border,
      borderRadius: 12,
      padding: 12,
    },
    fileName: {
      color: THEME.text,
      fontSize: 13,
      fontWeight: '800',
      flex: 1,
      marginRight: 8,
    },
    sourceBadge: {
      backgroundColor: THEME.accentMuted,
      borderWidth: 1,
      borderColor: withAlpha(THEME.accent, 0.45),
      borderRadius: 999,
      paddingHorizontal: 9,
      paddingVertical: 3,
    },
    sourceBadgeText: {
      color: THEME.accent,
      fontSize: 10,
      fontWeight: '900',
      letterSpacing: 0.6,
    },
    kpiGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginHorizontal: -4,
      marginTop: 10,
    },
    kpiWrap: {
      width: '50%',
      padding: 4,
    },
    kpiBox: {
      backgroundColor: THEME.surfaceLight,
      borderWidth: 1,
      borderColor: THEME.border,
      borderRadius: 12,
      padding: 12,
    },
    kpiVal: {
      color: THEME.text,
      fontFamily: FONT_DISPLAY,
      fontSize: 20,
      fontWeight: '800',
      ...TABULAR_NUMS,
    },
    kpiLabel: {
      color: THEME.textMuted,
      fontSize: 11,
      fontWeight: '700',
      marginTop: 2,
    },
    sectionLabel: {
      color: THEME.textMuted,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.7,
      textTransform: 'uppercase',
      marginTop: 14,
      marginBottom: 8,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    exChip: {
      backgroundColor: THEME.surfaceLight,
      borderWidth: 1,
      borderColor: withAlpha(THEME.accent, 0.32),
      borderRadius: 8,
      paddingHorizontal: 9,
      paddingVertical: 5,
      marginRight: 6,
      marginBottom: 6,
    },
    exChipText: {
      color: THEME.text,
      fontSize: 11,
      fontWeight: '700',
    },
    workoutRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: THEME.surfaceLight,
      borderWidth: 1,
      borderColor: THEME.border,
      borderRadius: 11,
      paddingHorizontal: 12,
      paddingVertical: 9,
      marginBottom: 6,
    },
    workoutTitle: {
      color: THEME.text,
      fontSize: 13,
      fontWeight: '700',
    },
    workoutMeta: {
      color: THEME.textMuted,
      fontSize: 11,
      marginTop: 2,
      ...TABULAR_NUMS,
    },
    footerRow: {
      flexDirection: 'row',
      padding: 16,
      borderTopWidth: 1,
      borderTopColor: THEME.border,
      backgroundColor: THEME.surface,
    },
    secondaryBtn: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: THEME.surfaceLight,
      borderWidth: 1,
      borderColor: THEME.borderStrong,
      borderRadius: 12,
      paddingVertical: 12,
      marginRight: 10,
    },
    secondaryBtnText: {
      color: THEME.text,
      fontSize: 13,
      fontWeight: '800',
    },
    confirmBtn: {
      flex: 1.4,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: THEME.accent,
      borderRadius: 12,
      paddingVertical: 12,
      paddingHorizontal: 14,
    },
    confirmBtnText: {
      color: '#FFF',
      fontSize: 13,
      fontWeight: '800',
    },
    successWrap: {
      alignItems: 'center',
      paddingVertical: 22,
      paddingHorizontal: 14,
    },
    successCircle: {
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: withAlpha(THEME.success, 0.16),
      borderWidth: 1.5,
      borderColor: withAlpha(THEME.success, 0.5),
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 14,
    },
  });

let s = buildStyles();
export const rebuildImportStyles = () => {
  s = buildStyles();
  return s;
};

export function WorkoutImportModal({
  visible,
  onClose,
  existingHistory,
  existingExercises,
  onConfirmImport,
}) {
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [importing, setImporting] = useState(false);
  const [resultSummary, setResultSummary] = useState(null);
  const [showAllCustom, setShowAllCustom] = useState(false);

  const fileInputRef = useRef(null);
  const dropZoneRef = useRef(null);

  const resetState = () => {
    setDragOver(false);
    setFileName('');
    setPreview(null);
    setErrorMsg('');
    setImporting(false);
    setResultSummary(null);
    setShowAllCustom(false);
  };

  const handleClose = () => {
    resetState();
    onClose && onClose();
  };

  const processSelectedFile = async (file) => {
    if (!file) return;
    setErrorMsg('');
    setResultSummary(null);
    const name = file.name || 'workout-export';
    const lower = name.toLowerCase();
    if (!lower.endsWith('.csv') && !lower.endsWith('.json')) {
      setPreview(null);
      setFileName(name);
      setErrorMsg('Unsupported file type. Please choose a .csv (Hevy / Liftoff) or .json (Liftoff) file.');
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseWorkoutImport({
        fileName: name,
        content: text,
        existingHistory,
        existingExercises,
        targetUnit: 'kg',
      });
      setFileName(name);
      setPreview(parsed);
    } catch (err) {
      setFileName(name);
      setPreview(null);
      setErrorMsg(err?.message || 'Could not parse this workout file.');
    }
  };

  // Attach native web drag-and-drop listeners directly on the dropzone DOM node
  useEffect(() => {
    if (Platform.OS !== 'web' || !visible || preview || resultSummary) return undefined;
    const node = dropZoneRef.current;
    if (!node || typeof node.addEventListener !== 'function') return undefined;

    const onDragOver = (e) => {
      e.preventDefault();
      e.stopPropagation();
      setDragOver(true);
    };
    const onDragLeave = (e) => {
      e.preventDefault();
      e.stopPropagation();
      setDragOver(false);
    };
    const onDrop = (e) => {
      e.preventDefault();
      e.stopPropagation();
      setDragOver(false);
      const dropped = e.dataTransfer?.files?.[0];
      if (dropped) processSelectedFile(dropped);
    };

    node.addEventListener('dragover', onDragOver);
    node.addEventListener('dragleave', onDragLeave);
    node.addEventListener('drop', onDrop);
    return () => {
      node.removeEventListener('dragover', onDragOver);
      node.removeEventListener('dragleave', onDragLeave);
      node.removeEventListener('drop', onDrop);
    };
  }, [visible, preview, resultSummary, existingHistory, existingExercises]);

  const triggerWebPicker = () => {
    if (Platform.OS === 'web' && fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleConfirm = async () => {
    if (!preview || preview.newWorkouts.length === 0 || importing) return;
    setImporting(true);
    setErrorMsg('');
    try {
      const outcome = await onConfirmImport(preview);
      setResultSummary(outcome || {
        sourceLabel: preview.sourceLabel,
        importedWorkouts: preview.newWorkouts.length,
        importedSets: preview.totalSets,
        skippedDuplicates: preview.duplicateCount,
        addedExercises: preview.newCustomExercises.length,
        newPrsCount: 0,
      });
      setPreview(null);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to save imported workouts.');
    } finally {
      setImporting(false);
    }
  };

  const unitNotice = preview
    ? preview.detectedUnits.includes('lbs')
      ? 'Converted lbs → kg'
      : 'Weights in kg'
    : '';

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={handleClose}>
      <View style={s.overlay}>
        <View style={s.sheet}>
          <View style={s.header}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={s.modalTitle}>Import Workouts</Text>
              <Text style={s.modalSub}>Hevy (.csv) · Liftoff (.csv, .json)</Text>
            </View>
            <TouchableOpacity
              style={s.closeBtn}
              onPress={handleClose}
              accessibilityLabel="Close import workouts modal"
            >
              <Ionicons name="close" size={20} color={THEME.text} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ padding: 16 }}
          >
            {resultSummary ? (
              <View style={s.successWrap}>
                <View style={s.successCircle}>
                  <Ionicons name="checkmark" size={30} color={THEME.success} />
                </View>
                <Text style={[s.modalTitle, { textAlign: 'center' }]}>Import Complete</Text>
                <Text style={[s.muted, { textAlign: 'center', marginTop: 6 }]}>
                  Imported {resultSummary.importedWorkouts} workout{resultSummary.importedWorkouts === 1 ? '' : 's'} ({resultSummary.importedSets} sets) from {resultSummary.sourceLabel}.
                  {resultSummary.skippedDuplicates > 0
                    ? ` Skipped ${resultSummary.skippedDuplicates} duplicate${resultSummary.skippedDuplicates === 1 ? '' : 's'}.`
                    : ''}
                  {resultSummary.addedExercises > 0
                    ? ` Added ${resultSummary.addedExercises} custom exercise${resultSummary.addedExercises === 1 ? '' : 's'}.`
                    : ''}
                  {' '}History, heatmaps, strength ranks, and PRs have been recalculated.
                </Text>
                <TouchableOpacity
                  style={[s.primaryBtn, { width: '100%', marginTop: 18 }]}
                  onPress={handleClose}
                  activeOpacity={0.85}
                >
                  <Text style={[s.primaryBtnText, { marginLeft: 0 }]}>Done</Text>
                </TouchableOpacity>
              </View>
            ) : !preview ? (
              <>
                {Platform.OS === 'web' ? (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv,.json,text/csv,application/json"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target?.files?.[0];
                        if (f) processSelectedFile(f);
                      }}
                    />
                    <View ref={dropZoneRef}>
                      <TouchableOpacity
                        style={[s.dropzone, dragOver && s.dropzoneActive]}
                        onPress={triggerWebPicker}
                        activeOpacity={0.85}
                        accessibilityLabel="Select workout CSV or JSON file"
                      >
                        <View style={s.dropIconWrap}>
                          <Ionicons name="cloud-upload-outline" size={26} color={THEME.accent} />
                        </View>
                        <Text style={s.dropTitle}>
                          {dragOver ? 'Drop file to preview' : 'Drop .csv or .json here, or tap to browse'}
                        </Text>
                        <Text style={s.dropHint}>
                          Auto-detects Hevy (.csv) and Liftoff (.csv / .json) exports
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </>
                ) : (
                  <View style={s.dropzone}>
                    <View style={s.dropIconWrap}>
                      <Ionicons name="cloud-upload-outline" size={26} color={THEME.accent} />
                    </View>
                    <Text style={s.dropTitle}>Web Browser Required for File Import</Text>
                    <Text style={s.dropHint}>
                      Open KatTracker in your browser to drop or pick .csv and .json export files.
                    </Text>
                  </View>
                )}

                <View style={s.warningBox}>
                  <Ionicons name="warning-outline" size={18} color="#FBBF24" style={{ marginTop: 1 }} />
                  <Text style={s.warningText}>
                    Do not open and re-save your .csv file in Excel or Google Sheets before uploading — spreadsheet apps can break date formatting. Upload the raw export directly.
                  </Text>
                </View>

                {errorMsg ? (
                  <View style={s.errorBox}>
                    <Ionicons name="alert-circle-outline" size={18} color="#F87171" style={{ marginTop: 1 }} />
                    <Text style={s.errorText}>{errorMsg}</Text>
                  </View>
                ) : null}
              </>
            ) : (
              <>
                <View style={s.previewBanner}>
                  <Text style={s.fileName} numberOfLines={1}>
                    {fileName}
                  </Text>
                  <View style={s.sourceBadge}>
                    <Text style={s.sourceBadgeText}>{preview.sourceLabel.toUpperCase()}</Text>
                  </View>
                </View>

                <Text style={[s.muted, { marginTop: 8 }]}>
                  {unitNotice} · {preview.matchedExercisesCount ?? 0} matched · {preview.newCustomExercises.length} new custom
                </Text>

                <View style={s.kpiGrid}>
                  <View style={s.kpiWrap}>
                    <View style={s.kpiBox}>
                      <Text style={[s.kpiVal, { color: THEME.accent }]}>
                        {preview.newWorkouts.length}
                      </Text>
                      <Text style={s.kpiLabel}>
                        New Workouts ({preview.totalWorkoutsInFile} found)
                      </Text>
                    </View>
                  </View>
                  <View style={s.kpiWrap}>
                    <View style={s.kpiBox}>
                      <Text style={s.kpiVal}>
                        {preview.newWorkouts.length > 0 ? preview.totalSets : preview.totalSetsInFile}
                      </Text>
                      <Text style={s.kpiLabel}>
                        Total Sets{preview.warmupSets > 0 ? ` (${preview.warmupSets} warmup)` : ''}
                      </Text>
                    </View>
                  </View>
                  <View style={s.kpiWrap}>
                    <View style={s.kpiBox}>
                      <Text style={[s.kpiVal, preview.duplicateCount > 0 && { color: '#FBBF24' }]}>
                        {preview.duplicateCount}
                      </Text>
                      <Text style={s.kpiLabel}>Duplicates Skipped</Text>
                    </View>
                  </View>
                  <View style={s.kpiWrap}>
                    <View style={s.kpiBox}>
                      <Text style={s.kpiVal}>{preview.newCustomExercises.length}</Text>
                      <Text style={s.kpiLabel}>New Custom Exercises</Text>
                    </View>
                  </View>
                </View>

                {preview.newCustomExercises.length > 0 ? (
                  <>
                    <Text style={s.sectionLabel}>
                      New Custom Exercises ({preview.newCustomExercises.length})
                    </Text>
                    <View style={s.chipRow}>
                      {(showAllCustom ? preview.newCustomExercises : preview.newCustomExercises.slice(0, 14)).map((ex) => (
                        <View key={ex.name} style={s.exChip}>
                          <Text style={s.exChipText}>
                            + {ex.name}
                            {ex.inferredCategories?.length ? ` · ${ex.inferredCategories[0]}` : ''}
                          </Text>
                        </View>
                      ))}
                      {preview.newCustomExercises.length > 14 ? (
                        <TouchableOpacity
                          style={[s.exChip, { borderColor: THEME.accent, backgroundColor: THEME.accentMuted }]}
                          onPress={() => setShowAllCustom((v) => !v)}
                        >
                          <Text style={[s.exChipText, { color: THEME.accent }]}>
                            {showAllCustom ? 'Show less' : `+${preview.newCustomExercises.length - 14} more (tap to show all)`}
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </>
                ) : null}

                {preview.previewWorkouts.length > 0 ? (
                  <>
                    <Text style={s.sectionLabel}>Workouts to Import</Text>
                    {preview.previewWorkouts.slice(0, 5).map((w, idx) => (
                      <View key={`${w.dateStr}-${w.title}-${idx}`} style={s.workoutRow}>
                        <View style={{ flex: 1, marginRight: 8 }}>
                          <Text style={s.workoutTitle} numberOfLines={1}>
                            {w.title}
                          </Text>
                          <Text style={s.workoutMeta}>
                            {w.dateStr} · {w.exerciseCount} exercise{w.exerciseCount === 1 ? '' : 's'}
                          </Text>
                        </View>
                        <Text style={[s.workoutMeta, { color: THEME.text, fontWeight: '700' }]}>
                          {w.setCount} sets
                        </Text>
                      </View>
                    ))}
                    {preview.previewWorkouts.length > 5 ? (
                      <Text style={[s.muted, { textAlign: 'center', marginTop: 4 }]}>
                        +{preview.previewWorkouts.length - 5} more workout{preview.previewWorkouts.length - 5 === 1 ? '' : 's'}
                      </Text>
                    ) : null}
                  </>
                ) : (
                  <View style={s.warningBox}>
                    <Ionicons name="information-circle-outline" size={18} color="#FBBF24" style={{ marginTop: 1 }} />
                    <Text style={s.warningText}>
                      All {preview.duplicateCount} workout{preview.duplicateCount === 1 ? '' : 's'} in this file already exist in your history, so nothing new needs to be imported.
                    </Text>
                  </View>
                )}

                {errorMsg ? (
                  <View style={s.errorBox}>
                    <Ionicons name="alert-circle-outline" size={18} color="#F87171" style={{ marginTop: 1 }} />
                    <Text style={s.errorText}>{errorMsg}</Text>
                  </View>
                ) : null}
              </>
            )}
          </ScrollView>

          {preview && !resultSummary ? (
            <View style={s.footerRow}>
              <TouchableOpacity
                style={s.secondaryBtn}
                onPress={resetState}
                activeOpacity={0.85}
              >
                <Text style={s.secondaryBtnText}>Choose Another</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  s.confirmBtn,
                  (preview.newWorkouts.length === 0 || importing) && { opacity: 0.45 },
                ]}
                disabled={preview.newWorkouts.length === 0 || importing}
                onPress={handleConfirm}
                activeOpacity={0.85}
              >
                <Ionicons name="checkmark-circle-outline" size={17} color="#FFF" style={{ marginRight: 6 }} />
                <Text style={s.confirmBtnText}>
                  {importing
                    ? 'Importing...'
                    : preview.newWorkouts.length > 0
                      ? `Import ${preview.newWorkouts.length} Workout${preview.newWorkouts.length === 1 ? '' : 's'}`
                      : 'Nothing New'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

export function ImportWorkoutsCard({
  existingHistory,
  existingExercises,
  onConfirmImport,
  lastImportBanner,
}) {
  const [modalVisible, setModalVisible] = useState(false);

  return (
    <View style={s.card}>
      <View style={s.between}>
        <Text style={s.cardTitle}>Import Workouts</Text>
        <View style={s.sourcePill}>
          <Text style={s.sourcePillText}>HEVY · LIFTOFF</Text>
        </View>
      </View>
      <Text style={[s.muted, { marginTop: 6 }]}>
        Import past workouts from Hevy (.csv) or Liftoff (.csv / .json). Automatically converts units, skips duplicates, and updates your PRs, ranks, and heatmaps.
      </Text>

      <TouchableOpacity
        style={s.primaryBtn}
        onPress={() => setModalVisible(true)}
        activeOpacity={0.85}
        accessibilityLabel="Open Import Workouts modal"
      >
        <Ionicons name="cloud-upload-outline" size={17} color="#FFF" />
        <Text style={s.primaryBtnText}>Import .csv or .json</Text>
      </TouchableOpacity>

      {lastImportBanner ? (
        <View style={s.toastSuccess}>
          <Ionicons name="checkmark-circle" size={16} color={THEME.success} style={{ marginTop: 1 }} />
          <Text style={s.toastSuccessText}>{lastImportBanner}</Text>
        </View>
      ) : null}

      <WorkoutImportModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        existingHistory={existingHistory}
        existingExercises={existingExercises}
        onConfirmImport={onConfirmImport}
      />
    </View>
  );
}
