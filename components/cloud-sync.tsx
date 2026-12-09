import { useState } from "react";
import { Alert, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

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
  const [safetyPassword, setSafetyPassword] = useState("");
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
      t("النسخة السحابية ليست مشفرة من جهة التطبيق. سيطلب التطبيق كلمة مرور لنسخة أمان مشفرة، ثم اختيار مكان حفظها قبل استبدال البيانات المحلية.", "The cloud copy is not encrypted by the app. Before replacing local data, the app will ask for a password and a location for an encrypted safety file."),
      [
        { text: t("إلغاء", "Cancel"), style: "cancel" },
        { text: t("متابعة", "Continue"), onPress: () => setPendingCloudPayload(payload) },
      ],
    );
  };
  const closeRestore = () => {
    if (restoreBusy) return;
    setPendingCloudPayload(null);
    setSafetyPassword("");
  };
  const restoreCloudCopy = async () => {
    if (!pendingCloudPayload) return;
    if (safetyPassword.length < 8) {
      Alert.alert(t("كلمة المرور قصيرة", "Password is too short"), t("استخدم ثمانية أحرف على الأقل.", "Use at least eight characters."));
      return;
    }
    setRestoreBusy(true);
    const restored = await restoreLocalPayload(pendingCloudPayload, safetyPassword);
    setRestoreBusy(false);
    setPendingCloudPayload(null);
    setSafetyPassword("");
    if (restored) {
      Alert.alert(t("تمت الاستعادة", "Restored"), t("تم تنزيل البيانات بعد حفظ نسخة الأمان المشفرة.", "Data was restored after the encrypted safety file was saved."));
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
          <Text style={styles.title}>{t("كلمة مرور نسخة الأمان", "Safety-copy password")}</Text>
          <Text style={styles.text}>{t("أدخل كلمة مرور لا تقل عن 8 أحرف. ستُستخدم لتشفير نسخة أمان قابلة للاستعادة. اختر مكان حفظ الملف عند الطلب؛ إذا ألغيت الحفظ فلن تُستبدل البيانات.", "Enter a password of at least 8 characters for a recoverable encrypted safety file. Choose where to save it when prompted; canceling the save leaves your data unchanged.")}</Text>
          <TextInput value={safetyPassword} onChangeText={setSafetyPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholder={t("كلمة مرور نسخة الأمان", "Safety-copy password")} style={styles.passwordInput} />
          <View style={styles.modalActions}>
            <Pressable disabled={restoreBusy} onPress={closeRestore} style={styles.modalButton}><Text style={styles.modalButtonText}>{t("إلغاء", "Cancel")}</Text></Pressable>
            <Pressable disabled={restoreBusy} onPress={() => void restoreCloudCopy()} style={[styles.modalButton, styles.modalPrimary, restoreBusy && styles.disabled]}><Text style={styles.modalButtonText}>{restoreBusy ? t("جارٍ الحفظ…", "Saving…") : t("حفظ واستعادة", "Save and restore")}</Text></Pressable>
          </View>
        </View>
      </View>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 17, marginTop: 14 },
  title: { color: "#17212B", fontSize: 15, fontWeight: "800", textAlign: "right" },
  text: { color: "#667085", textAlign: "right", fontSize: 12, lineHeight: 19, marginTop: 7 },
  warning: { color: "#8A4B08", backgroundColor: "#FFF4E5", borderRadius: 9, padding: 9, textAlign: "right", fontSize: 11, lineHeight: 17, marginTop: 8 },
  button: { flex: 1, backgroundColor: "#17365D", borderRadius: 11, padding: 11, alignItems: "center", marginTop: 12 },
  buttonText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
  row: { flexDirection: "row-reverse", gap: 8 },
  disabled: { backgroundColor: "#98A2B3" },
  status: { color: "#0F9B8E", textAlign: "right", fontSize: 11, marginTop: 8 },
  preferenceBox: { backgroundColor: "#F2F7FA", borderRadius: 12, padding: 12, marginTop: 14 },
  preferenceTitle: { color: "#17365D", fontSize: 12, fontWeight: "800", textAlign: "right" },
  preferenceText: { color: "#667085", fontSize: 11, textAlign: "right", marginTop: 5 },
  modalShade: { flex: 1, justifyContent: "center", padding: 20, backgroundColor: "rgba(10, 20, 32, 0.55)" },
  modalCard: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 18 },
  passwordInput: { backgroundColor: "#F7F8FA", borderRadius: 10, padding: 12, marginTop: 14, color: "#17212B", textAlign: "left" },
  modalActions: { flexDirection: "row-reverse", gap: 8, marginTop: 12 },
  modalButton: { flex: 1, backgroundColor: "#667085", borderRadius: 10, padding: 12, alignItems: "center" },
  modalPrimary: { backgroundColor: "#17365D" },
  modalButtonText: { color: "#FFFFFF", fontWeight: "800", fontSize: 12 },
});
