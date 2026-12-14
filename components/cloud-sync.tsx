import { withAppPalette } from "@/lib/palette-styles";
import { useState } from "react";
import { Alert, Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { useAuth } from "@/hooks/use-auth";
import { startOAuthLogin } from "@/constants/oauth";
import { trpc } from "@/lib/trpc";
import { useFinance } from "@/lib/finance-context";
import { useAppPreferences } from "@/lib/app-preferences";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/number-format";

export function CloudSync() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const { getBackupPayload, restorePayload: restoreLocalPayload } = useFinance();
  const { language, numberStyle, updatedAt } = useAppPreferences();
  const { t } = useI18n();
  const cloud = trpc.cloud.get.useQuery(undefined, { enabled: isAuthenticated });
  const cloudPreferences = trpc.cloud.getPreferences.useQuery(undefined, { enabled: isAuthenticated });
  const save = trpc.cloud.save.useMutation({ onSuccess: () => Alert.alert(t("تم الحفظ السحابي", "Cloud copy saved"), t("أصبحت نسخة بياناتك مرتبطة بحسابك.", "Your data copy is now linked to your account.")), onError: () => Alert.alert(t("تعذر الحفظ", "Save failed"), t("تحقق من الاتصال وحاول مرة أخرى.", "Check your connection and try again.")) });
  const savePreferences = trpc.cloud.savePreferences.useMutation({ onSuccess: () => { cloudPreferences.refetch().catch(() => undefined); Alert.alert(t("تمت مزامنة الإعدادات", "Settings synced"), t("تم حفظ اللغة وشكل الأرقام في حسابك.", "Language and number style were saved to your account.")); }, onError: () => Alert.alert(t("تعذرت مزامنة الإعدادات", "Settings sync failed"), t("تحقق من الاتصال وحاول مرة أخرى.", "Check your connection and try again.")) });
  const [busy, setBusy] = useState(false);
  const [pendingCloudPayload, setPendingCloudPayload] = useState<string | null>(null);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const upload = () => Alert.alert(
    t("تنبيه خصوصية", "Privacy notice"),
    t("نسخة الحساب تُرسل كبيانات JSON غير مشفرة من جهة التطبيق. تابع فقط إذا كنت توافق على تخزين بياناتك المالية في خدمة الحساب.", "The account copy is sent as JSON without app-side end-to-end encryption. Continue only if you agree to store your financial data in the account service."),
    [
      { text: t("إلغاء", "Cancel"), style: "cancel" },
      { text: t("متابعة", "Continue"), onPress: () => {
        setBusy(true);
        void save.mutateAsync({ payload: getBackupPayload() }).catch(() => undefined).finally(() => setBusy(false));
      } },
    ],
  );
  const syncPreferences = () => savePreferences.mutate({ language, numberStyle, updatedAt, expectedUpdatedAt: cloudPreferences.data?.updatedAt ?? 0 });
  const download = () => {
    const payload = cloud.data?.payload;
    if (!payload) return Alert.alert(t("لا توجد نسخة سحابية", "No cloud copy"), t("احفظ نسخة من هذا الجهاز أولًا.", "Save a copy from this device first."));
    Alert.alert(
      t("استعادة النسخة السحابية؟", "Restore cloud copy?"),
      t("النسخة السحابية غير مشفرة من جهة التطبيق. قبل الاستعادة سيطلب منك التطبيق حفظ نسخة JSON عادية من بيانات هذا الجهاز.", "The cloud copy is not encrypted by the app. Before restoring it, the app will ask you to save a readable JSON safety copy of this device."),
      [
        { text: t("إلغاء", "Cancel"), style: "cancel" },
        { text: t("متابعة", "Continue"), onPress: () => setPendingCloudPayload(payload) },
      ],
    );
  };
  const closeRestore = () => {
    if (restoreBusy) return;
    setPendingCloudPayload(null);
  };
  const restoreCloudCopy = async () => {
    if (!pendingCloudPayload) return;
    setRestoreBusy(true);
    const restored = await restoreLocalPayload(pendingCloudPayload);
    setRestoreBusy(false);
    setPendingCloudPayload(null);
    if (restored) {
      Alert.alert(t("تمت الاستعادة", "Restored"), t("تم تنزيل البيانات بعد حفظ نسخة JSON عادية من البيانات السابقة.", "Data was restored after saving a readable JSON copy of the previous data."));
    } else {
      Alert.alert(t("لم تتغير البيانات", "Data unchanged"), t("تعذر التحقق من النسخة أو حفظ نسخة الأمان. أُلغيت الاستعادة.", "The cloud copy could not be validated or the safety file was not saved. Restore was canceled."));
    }
  };
  if (authLoading) return null;
  return <>
    <View style={styles.card}>
      <Text style={styles.title}>{t("الحفظ على الجهاز والبريد", "Device and email storage")}</Text>
      {!isAuthenticated ? <>
        <Text style={styles.text}>{t("بياناتك محفوظة على الجهاز. إذا اخترت تسجيل الدخول ومزامنة نسخة، تُرسل البيانات المالية كـJSON غير مشفر من جهة التطبيق إلى خدمة الحساب.", "Your data is stored on this device. If you sign in and sync a copy, financial data is sent as JSON without app-side encryption to the account service.")}</Text>
        <Pressable onPress={() => startOAuthLogin()} style={styles.button}><Text style={styles.buttonText}>{t("تسجيل الدخول بالبريد", "Sign in with email")}</Text></Pressable>
      </> : <>
        <Text style={styles.text}>{t("مرتبط بالحساب", "Linked account")}: {user?.email ?? user?.name ?? t("حسابك", "your account")}</Text>
        <Text style={styles.warning}>{t("النسخ السحابي غير مشفر من طرف التطبيق. تظهر رسالة تأكيد قبل إرسال البيانات.", "Cloud copies are not end-to-end encrypted by the app. A confirmation appears before data is sent.")}</Text>
        <View style={styles.row}>
          <Pressable disabled={busy} onPress={upload} style={[styles.button, busy && styles.disabled]}><Text style={styles.buttonText}>{busy ? t("جارٍ الحفظ…", "Saving…") : t("حفظ نسخة سحابية", "Save cloud copy")}</Text></Pressable>
          <Pressable disabled={!cloud.data} onPress={download} style={[styles.button, !cloud.data && styles.disabled]}><Text style={styles.buttonText}>{t("استعادة السحابة", "Restore cloud")}</Text></Pressable>
        </View>
        <Text style={styles.status}>{cloud.isFetching ? t("جارٍ فحص النسخة…", "Checking copy…") : cloud.data ? `${t("آخر نسخة", "Last copy")}: ${formatDate(cloud.data.updatedAt, language, numberStyle)}` : t("لا توجد نسخة محفوظة", "No saved copy")}</Text>
        <View style={styles.preferenceBox}>
          <Text style={styles.preferenceTitle}>{t("مزامنة إعدادات اللغة والأرقام", "Language and number settings sync")}</Text>
          <Text style={styles.preferenceText}>{cloudPreferences.data ? `${t("آخر مزامنة", "Last copy")}: ${formatDate(cloudPreferences.data.updatedAt, language, numberStyle)}` : t("لم تتم مزامنة هذه الإعدادات بعد.", "These settings have not been synced yet.")}</Text>
          <Pressable disabled={savePreferences.isPending} onPress={syncPreferences} style={[styles.button, savePreferences.isPending && styles.disabled]}><Text style={styles.buttonText}>{savePreferences.isPending ? t("جارٍ المزامنة…", "Syncing…") : t("مزامنة الإعدادات الآن", "Sync settings now")}</Text></Pressable>
        </View>
      </>}
    </View>
    <Modal visible={pendingCloudPayload !== null} transparent animationType="fade" onRequestClose={closeRestore}>
      <View style={styles.modalShade}>
        <View style={styles.modalCard}>
          <Text style={styles.title}>{t("تأكيد استعادة النسخة", "Confirm cloud restore")}</Text>
          <Text style={styles.text}>{t("سيتم حفظ نسخة JSON عادية من بيانات هذا الجهاز قبل استبدالها بالنسخة السحابية. يمكنك قراءة النسخة المحفوظة لاحقًا.", "A readable JSON copy of this device's data will be saved before it is replaced by the cloud copy. You can open that safety file later.")}</Text>
          <View style={styles.modalActions}>
            <Pressable disabled={restoreBusy} onPress={closeRestore} style={styles.modalButton}>
              <Text style={styles.modalButtonText}>{t("إلغاء", "Cancel")}</Text>
            </Pressable>
            <Pressable disabled={restoreBusy} onPress={() => void restoreCloudCopy()} style={[styles.modalButton, styles.modalPrimary, restoreBusy && styles.disabled]}>
              <Text style={styles.modalButtonText}>{restoreBusy ? t("جارٍ الاستعادة…", "Restoring…") : t("حفظ واستعادة", "Save and restore")}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  </>;
}

const styles = withAppPalette(StyleSheet.create({
  card: { backgroundColor: "#F8F7F2", borderRadius: 18, padding: 17, marginTop: 14 },
  title: { color: "#17212B", fontSize: 15, fontWeight: "800", textAlign: "right" },
  text: { color: "#667085", textAlign: "right", fontSize: 12, lineHeight: 19, marginTop: 7 },
  warning: { color: "#8A4B08", backgroundColor: "#FFF4E5", borderRadius: 9, padding: 9, textAlign: "right", fontSize: 11, lineHeight: 17, marginTop: 8 },
  button: { flex: 1, backgroundColor: "#E4EEE8", borderRadius: 11, padding: 11, alignItems: "center", marginTop: 12 },
  buttonText: { color: "#252B27", fontSize: 11, fontWeight: "800" },
  row: { flexDirection: "row-reverse", gap: 8 },
  disabled: { backgroundColor: "#98A2B3" },
  status: { color: "#303A34", textAlign: "right", fontSize: 11, marginTop: 8 },
  preferenceBox: { backgroundColor: "#F2F7FA", borderRadius: 12, padding: 12, marginTop: 14 },
  preferenceTitle: { color: "#303A34", fontSize: 12, fontWeight: "800", textAlign: "right" },
  preferenceText: { color: "#667085", fontSize: 11, textAlign: "right", marginTop: 5 },
  modalShade: { flex: 1, justifyContent: "center", padding: 20, backgroundColor: "rgba(10, 20, 32, 0.55)" },
  modalCard: { backgroundColor: "#F8F7F2", borderRadius: 18, padding: 18 },
  modalActions: { flexDirection: "row-reverse", gap: 8, marginTop: 12 },
  modalButton: { flex: 1, backgroundColor: "#667085", borderRadius: 10, padding: 12, alignItems: "center" },
  modalPrimary: { backgroundColor: "#E4EEE8" },
  modalButtonText: { color: "#252B27", fontWeight: "800", fontSize: 12 },
}));
