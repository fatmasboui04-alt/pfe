import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import QRCode from "react-native-qrcode-svg";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FeedbackBanner } from "@/components/FeedbackBanner";
import { Input } from "@/components/Input";
import { PhoneInput } from "@/components/PhoneInput";
import { useAuth } from "@/lib/auth";
import {
  TUNISIA_DIAL_CODE,
  buildPaymentRequestQrPayload,
  formatContactName,
  formatCurrency,
  formatPhoneDisplay,
  normalizePhone,
  parsePaymentRequestQrPayload,
  sanitizeAmountInput,
  validatePaymentLabel,
  validateTransferAmount,
  validateTransferNote,
  validateWalletPhone,
} from "@/lib/utils";
import {
  getActivity,
  getContacts,
  getWalletSnapshot,
  sendMoney,
  subscribeToWalletRealtime,
} from "@/lib/wallet";
import { ActivityRow, ContactRow } from "@/types";

export default function SendScreen() {
  const { appUser } = useAuth();
  const [mode, setMode] = useState<"send" | "receive">("send");
  const [recipientPhone, setRecipientPhone] = useState(TUNISIA_DIAL_CODE);
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [previewBalance, setPreviewBalance] = useState<number | null>(null);
  const [currentBalance, setCurrentBalance] = useState(0);
  const [recentRecipients, setRecentRecipients] = useState<Array<{ phone: string; name: string | null }>>([]);
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [paymentLabel, setPaymentLabel] = useState("");
  const [transferNote, setTransferNote] = useState("");
  const [requestAmount, setRequestAmount] = useState("");
  const [requestLabel, setRequestLabel] = useState("");
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerLocked, setScannerLocked] = useState(false);
  const [confirmPayment, setConfirmPayment] = useState<{
    recipientPhone: string;
    amount: number;
    nextBalance: number;
    paymentLabel?: string;
    note?: string;
  } | null>(null);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error" | "info";
    title: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    const loadSendContext = async () => {
      const [walletResult, activityResult, contactsResult] = await Promise.all([
        getWalletSnapshot(),
        getActivity(),
        getContacts(),
      ]);

      if (!walletResult.error) {
        setCurrentBalance(walletResult.balance ?? 0);
      }

      if (!activityResult.error) {
        const recentPhones: Array<{ phone: string; name: string | null }> = [];
        activityResult.items.forEach((item: ActivityRow) => {
          if (!recentPhones.find((entry) => entry.phone === item.other_phone)) {
            recentPhones.push({
              phone: item.other_phone,
              name: item.other_name,
            });
          }
        });
        setRecentRecipients(recentPhones.slice(0, 4));
      }

      if (!contactsResult.error) {
        setContacts(contactsResult.items);
      }
    };

    void loadSendContext();
  }, []);

  useEffect(() => {
    if (!appUser?.id) {
      return;
    }

    return subscribeToWalletRealtime(
      "send-realtime",
      async () => {
        const walletResult = await getWalletSnapshot();
        if (!walletResult.error) {
          setCurrentBalance(walletResult.balance ?? 0);
        }
      },
      appUser.id
    );
  }, [appUser?.id]);

  useEffect(() => {
    const parsedAmount = Number(amount);

    if (!amount || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setPreviewBalance(null);
      return;
    }

    setPreviewBalance(Math.max(currentBalance - parsedAmount, 0));
  }, [amount, currentBalance]);

  const handleAmountChange = (value: string) => {
    setAmount(sanitizeAmountInput(value));
  };

  const requestAmountError = validateTransferAmount(requestAmount);
  const requestLabelError = validatePaymentLabel(requestLabel);
  const canGenerateQr = !requestAmountError && !requestLabelError && Boolean(appUser?.phone);

  const executeTransfer = async (input: {
    recipientPhone: string;
    amount: string;
    paymentLabel?: string;
    note?: string;
  }) => {
    const normalizedPhone = normalizePhone(input.recipientPhone);
    const phoneError = validateWalletPhone(normalizedPhone);

    if (phoneError) {
      setFeedback({ tone: "error", title: "Phone error", message: phoneError });
      return;
    }

    const amountError = validateTransferAmount(input.amount);

    if (amountError) {
      setFeedback({ tone: "error", title: "Amount error", message: amountError });
      return;
    }

    const noteError = validateTransferNote(input.note ?? "");

    if (noteError) {
      setFeedback({ tone: "error", title: "Note error", message: noteError });
      return;
    }

    const parsedAmount = Number(input.amount);
    const wallet = await getWalletSnapshot();

    if (wallet.error) {
      setFeedback({ tone: "error", title: "Wallet error", message: wallet.error });
      return;
    }

    const balanceNow = wallet.balance ?? 0;
    const nextBalance = balanceNow - parsedAmount;

    if (nextBalance < 0) {
      setFeedback({
        tone: "error",
        title: "Insufficient balance",
        message: "Add demo funds or send a smaller amount.",
      });
      return;
    }

    setConfirmPayment({
      recipientPhone: normalizedPhone,
      amount: parsedAmount,
      nextBalance,
      paymentLabel: input.paymentLabel,
      note: input.note?.trim() || undefined,
    });
  };

  const handleConfirmPayment = async () => {
    if (!confirmPayment) {
      return;
    }

    setLoading(true);
    const result = await sendMoney({
      amount: confirmPayment.amount,
      recipientPhone: confirmPayment.recipientPhone,
      note: confirmPayment.note,
      label: confirmPayment.paymentLabel,
      source: confirmPayment.paymentLabel ? "qr" : "manual",
    });
    setLoading(false);

    if (result.error) {
      setConfirmPayment(null);
      setFeedback({ tone: "error", title: "Transfer failed", message: result.error });
      return;
    }

    setRecipientPhone(confirmPayment.recipientPhone);
    setAmount("");
    setPaymentLabel("");
    setTransferNote("");
    setCurrentBalance(confirmPayment.nextBalance);
    setPreviewBalance(null);
    setConfirmPayment(null);
    router.replace({
      pathname: "/receipt",
      params: {
        type: "single",
        id: result.transaction?.id ?? "",
        amount: String(confirmPayment.amount),
        recipient: confirmPayment.recipientPhone,
        label: confirmPayment.paymentLabel ?? "",
        note: confirmPayment.note ?? "",
      },
    });
  };

  const handleOpenScanner = async () => {
    if (!cameraPermission?.granted) {
      const permission = await requestCameraPermission();

      if (!permission.granted) {
        setFeedback({
          tone: "info",
          title: "Camera access needed",
          message: "Allow camera access to scan wallet QR codes.",
        });
        return;
      }
    }

    setScannerLocked(false);
    setScannerOpen(true);
  };

  const handleScanQr = (rawValue: string) => {
    if (scannerLocked) {
      return;
    }

    const parsedRequest = parsePaymentRequestQrPayload(rawValue);

    if (!parsedRequest) {
      setScannerLocked(true);
      setScannerOpen(false);
      setFeedback({
        tone: "error",
        title: "Invalid QR",
        message: "Scan a TuniCash payment request QR code.",
      });
      setScannerLocked(false);
      return;
    }

    setScannerLocked(true);
    setScannerOpen(false);
    void executeTransfer({
      recipientPhone: parsedRequest.phone,
      amount: parsedRequest.amount,
      paymentLabel: parsedRequest.label,
      note: parsedRequest.label,
    });
  };

  const handleSend = async () => {
    await executeTransfer({
      recipientPhone,
      amount,
      paymentLabel,
      note: transferNote,
    });
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.select({ ios: "padding", android: undefined })}
      className="flex-1 bg-background"
    >
      <ScrollView
        className="flex-1 bg-background"
        contentContainerStyle={{ padding: 24, gap: 20 }}
      >
        <View className="mt-10">
          <Text className="text-sm font-semibold uppercase tracking-[3px] text-primary">
            Payments
          </Text>
          <Text className="mt-3 text-3xl font-bold text-text">
            Send money or receive it with a payment QR.
          </Text>
          <Text className="mt-4 text-sm leading-6 text-muted">
            Use Send for direct transfers and Receive to create a QR for a specific payment request.
          </Text>
        </View>

        {feedback ? (
          <FeedbackBanner
            message={feedback.message}
            onClose={() => setFeedback(null)}
            title={feedback.title}
            tone={feedback.tone}
          />
        ) : null}

        <View className="flex-row gap-3">
          <Pressable
            className={`flex-1 rounded-2xl px-4 py-4 ${mode === "send" ? "bg-primary" : "border border-border bg-card"}`}
            onPress={() => setMode("send")}
          >
            <Text
              className={`text-center text-base font-bold ${
                mode === "send" ? "text-background" : "text-text"
              }`}
            >
              Send
            </Text>
          </Pressable>
          <Pressable
            className={`flex-1 rounded-2xl px-4 py-4 ${mode === "receive" ? "bg-primary" : "border border-border bg-card"}`}
            onPress={() => setMode("receive")}
          >
            <Text
              className={`text-center text-base font-bold ${
                mode === "receive" ? "text-background" : "text-text"
              }`}
            >
              Receive
            </Text>
          </Pressable>
        </View>

        {mode === "send" ? (
          <>
            <Card className="gap-5">
              <View className="rounded-2xl border border-[#163321] bg-[#101a13] px-4 py-4">
                <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
                  Available now
                </Text>
                <Text className="mt-2 text-2xl font-bold text-text">
                  {formatCurrency(currentBalance)}
                </Text>
              </View>

              <View>
                <Text className="mb-2 text-sm font-semibold text-text">Recipient phone</Text>
                <PhoneInput autoComplete="tel" onChangeText={setRecipientPhone} value={recipientPhone} />
                <Text className="mt-2 text-xs leading-5 text-muted">
                  Example: {formatPhoneDisplay(`${TUNISIA_DIAL_CODE}98765432`)}
                </Text>
              </View>

              <Button onPress={handleOpenScanner} title="Scan QR code" variant="ghost" />

              {paymentLabel ? (
                <View className="rounded-2xl border border-[#163321] bg-[#101a13] px-4 py-4">
                  <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
                    Payment request
                  </Text>
                  <Text className="mt-2 text-lg font-semibold text-text">{paymentLabel}</Text>
                  <Pressable className="mt-3 self-start" onPress={() => setPaymentLabel("")}>
                    <Text className="text-sm font-semibold text-primary">Clear request</Text>
                  </Pressable>
                </View>
              ) : null}

              {recentRecipients.length > 0 ? (
                <View>
                  <Text className="mb-3 text-sm font-semibold text-text">Recent recipients</Text>
                  <View className="flex-row flex-wrap gap-2">
                    {recentRecipients.map((recipient) => (
                      <Pressable
                        className="rounded-full border border-border bg-background px-3 py-2"
                        key={recipient.phone}
                        onPress={() => setRecipientPhone(recipient.phone)}
                      >
                        <Text className="text-xs font-semibold text-text">
                          {recipient.name?.trim() || formatPhoneDisplay(recipient.phone)}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}

              {contacts.length > 0 ? (
                <View>
                  <Text className="mb-3 text-sm font-semibold text-text">Saved contacts</Text>
                  <View className="gap-2">
                    {contacts.slice(0, 4).map((contact) => (
                      <Pressable
                        className="rounded-2xl border border-border bg-background px-4 py-3"
                        key={contact.id}
                        onPress={() => setRecipientPhone(contact.phone)}
                      >
                        <Text className="text-sm font-semibold text-text">
                          {formatContactName(contact)}
                        </Text>
                        <Text className="mt-1 text-xs text-muted">
                          {formatPhoneDisplay(contact.phone)}
                        </Text>
                        {contact.company?.trim() ? (
                          <Text className="mt-1 text-xs text-muted">{contact.company}</Text>
                        ) : null}
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}

              <View>
                <Text className="mb-2 text-sm font-semibold text-text">Amount (TND)</Text>
                <Input
                  keyboardType="numeric"
                  onChangeText={handleAmountChange}
                  placeholder="50"
                  value={amount}
                />
                <Text className="mt-2 text-xs leading-5 text-muted">
                  Use numbers only, with up to two decimals.
                </Text>
              </View>

              <View>
                <Text className="mb-2 text-sm font-semibold text-text">Note</Text>
                <Input
                  autoCapitalize="sentences"
                  onChangeText={setTransferNote}
                  placeholder="Dinner, ride, ticket..."
                  value={transferNote}
                />
              </View>

              <View>
                <Text className="mb-3 text-sm font-semibold text-text">Quick amounts</Text>
                <View className="flex-row flex-wrap gap-2">
                  {[10, 25, 50, 100].map((quickAmount) => (
                    <Pressable
                      className="rounded-full border border-border bg-background px-4 py-2"
                      key={quickAmount}
                      onPress={() => setAmount(String(quickAmount))}
                    >
                      <Text className="text-sm font-semibold text-text">{quickAmount} TND</Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <Button isLoading={loading} onPress={handleSend} title="Confirm transfer" />
            </Card>

            <View className="flex-row gap-3">
              <Card className="flex-1">
                <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
                  Recipient preview
                </Text>
                <Text className="mt-3 text-lg font-semibold text-text">
                  {formatPhoneDisplay(recipientPhone)}
                </Text>
              </Card>
              <Card className="flex-1">
                <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
                  After send
                </Text>
                <Text className="mt-3 text-lg font-semibold text-text">
                  {previewBalance === null ? "Preview after confirm" : formatCurrency(previewBalance)}
                </Text>
              </Card>
            </View>

            <Card>
              <Text className="text-lg font-semibold text-text">Before you send</Text>
              <View className="mt-4 gap-3">
                <View className="rounded-2xl border border-border bg-background px-4 py-3">
                  <Text className="text-sm text-muted">
                    Recipient numbers always use the fixed Tunisia prefix.
                  </Text>
                </View>
                <View className="rounded-2xl border border-border bg-background px-4 py-3">
                  <Text className="text-sm text-muted">
                    Balance is checked before the transfer is committed.
                  </Text>
                </View>
                <View className="rounded-2xl border border-border bg-background px-4 py-3">
                  <Text className="text-sm text-muted">
                    Payment QR scans can prefill the amount and payment label.
                  </Text>
                </View>
              </View>
            </Card>
          </>
        ) : (
          <>
            <Card className="gap-5 items-center">
              <View className="w-full rounded-2xl border border-[#163321] bg-[#101a13] px-4 py-4">
                <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
                  Your wallet
                </Text>
                <Text className="mt-2 text-lg font-semibold text-text">
                  {appUser?.phone ? formatPhoneDisplay(appUser.phone) : "No phone linked"}
                </Text>
              </View>

              {canGenerateQr ? (
                <>
                  <View className="mt-2 rounded-[28px] bg-white p-5">
                    <QRCode
                      backgroundColor="#FFFFFF"
                      color="#0D0D0D"
                      size={190}
                      value={buildPaymentRequestQrPayload({
                        phone: appUser?.phone ?? "",
                        amount: requestAmount,
                        label: requestLabel,
                      })}
                    />
                  </View>
                  <Text className="text-center text-sm font-semibold text-text">
                    {requestLabel} - {requestAmount} TND
                  </Text>
                  <Text className="text-center text-xs leading-5 text-muted">
                    Anyone who scans this QR will get the exact payment request ready to confirm.
                  </Text>
                </>
              ) : (
                <View className="w-full rounded-2xl border border-dashed border-border px-4 py-8">
                  <Text className="text-center text-sm leading-6 text-muted">
                    No active payment request yet. Create one when you need to receive a fixed
                    amount.
                  </Text>
                </View>
              )}

              <Button
                onPress={() => setRequestModalOpen(true)}
                title={canGenerateQr ? "Edit payment request" : "Create payment request"}
              />
            </Card>

            <Card>
              <Text className="text-lg font-semibold text-text">Receive with QR</Text>
              <View className="mt-3 gap-3">
                <Text className="text-sm leading-6 text-muted">
                  Create a QR for a fixed payment such as an event ticket, booth fee, registration,
                  or one-time entry.
                </Text>
                <Text className="text-sm leading-6 text-muted">
                  When someone scans it, the app shows the request in a confirmation card before
                  payment.
                </Text>
              </View>
            </Card>
          </>
        )}
      </ScrollView>

      <Modal animationType="slide" transparent visible={scannerOpen}>
        <View className="flex-1 justify-end bg-black/70">
          <View className="rounded-t-[32px] bg-background px-6 pb-10 pt-6">
            <View className="flex-row items-center justify-between">
              <Text className="text-xl font-bold text-text">Scan payment QR</Text>
              <Pressable onPress={() => setScannerOpen(false)}>
                <Text className="text-sm font-semibold text-primary">Close</Text>
              </Pressable>
            </View>

            <Text className="mt-3 text-sm leading-6 text-muted">
              Point the camera at a TuniCash payment request QR to fill the recipient and requested
              amount.
            </Text>

            <View className="mt-6 overflow-hidden rounded-[28px] border border-border">
              <CameraView
                barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                className="h-80 w-full"
                onBarcodeScanned={({ data }) => handleScanQr(data)}
              />
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        onRequestClose={() => setRequestModalOpen(false)}
        transparent
        visible={requestModalOpen}
      >
        <View className="flex-1 justify-end bg-black/70">
          <View className="rounded-t-[32px] bg-background px-6 pb-10 pt-6">
            <View className="flex-row items-center justify-between">
              <Text className="text-xl font-bold text-text">Payment request</Text>
              <Pressable onPress={() => setRequestModalOpen(false)}>
                <Text className="text-sm font-semibold text-primary">Close</Text>
              </Pressable>
            </View>

            <ScrollView className="mt-6" contentContainerStyle={{ gap: 16 }}>
              <View>
                <Text className="mb-2 text-sm font-semibold text-text">Payment label</Text>
                <Input
                  autoCapitalize="sentences"
                  onChangeText={setRequestLabel}
                  placeholder="Spring festival ticket"
                  value={requestLabel}
                />
              </View>

              <View>
                <Text className="mb-2 text-sm font-semibold text-text">Requested amount (TND)</Text>
                <Input
                  keyboardType="numeric"
                  onChangeText={(value) => setRequestAmount(sanitizeAmountInput(value))}
                  placeholder="35"
                  value={requestAmount}
                />
              </View>

              {canGenerateQr ? (
                <View className="rounded-2xl border border-[#163321] bg-[#101a13] px-4 py-4">
                  <Text className="text-sm font-semibold text-text">{requestLabel}</Text>
                  <Text className="mt-2 text-base text-muted">{requestAmount} TND</Text>
                </View>
              ) : (
                <View className="rounded-2xl border border-dashed border-border px-4 py-5">
                  <Text className="text-center text-sm leading-6 text-muted">
                    {requestLabelError ??
                      requestAmountError ??
                      "Fill the request details to generate a payment QR."}
                  </Text>
                </View>
              )}

              <Button
                onPress={() => {
                  if (canGenerateQr) {
                    setRequestModalOpen(false);
                  }
                }}
                title="Done"
                variant="ghost"
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal animationType="fade" transparent visible={Boolean(confirmPayment)}>
        <View className="flex-1 items-center justify-center bg-black/70 px-6">
          <Card className="w-full max-w-[380px] gap-5">
            <View>
              <Text className="text-sm font-semibold uppercase tracking-[3px] text-primary">
                Confirm payment
              </Text>
              <Text className="mt-3 text-2xl font-bold text-text">
                {confirmPayment?.paymentLabel ?? "Payment request"}
              </Text>
              <Text className="mt-3 text-sm leading-6 text-muted">
                Review the request below before sending money.
              </Text>
            </View>

            <View className="rounded-2xl border border-border bg-background px-4 py-4">
              <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
                Recipient
              </Text>
              <Text className="mt-2 text-lg font-semibold text-text">
                {confirmPayment ? formatPhoneDisplay(confirmPayment.recipientPhone) : ""}
              </Text>
            </View>

            {confirmPayment?.note ? (
              <View className="rounded-2xl border border-border bg-background px-4 py-4">
                <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
                  Note
                </Text>
                <Text className="mt-2 text-base font-semibold text-text">{confirmPayment.note}</Text>
              </View>
            ) : null}

            <View className="flex-row gap-3">
              <View className="flex-1 rounded-2xl border border-border bg-background px-4 py-4">
                <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
                  Amount
                </Text>
                <Text className="mt-2 text-lg font-semibold text-text">
                  {confirmPayment ? formatCurrency(confirmPayment.amount) : ""}
                </Text>
              </View>
              <View className="flex-1 rounded-2xl border border-border bg-background px-4 py-4">
                <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
                  After pay
                </Text>
                <Text className="mt-2 text-lg font-semibold text-text">
                  {confirmPayment ? formatCurrency(confirmPayment.nextBalance) : ""}
                </Text>
              </View>
            </View>

            <View className="gap-3">
              <Button isLoading={loading} onPress={handleConfirmPayment} title="Pay now" />
              <Button onPress={() => setConfirmPayment(null)} title="Cancel" variant="ghost" />
            </View>
          </Card>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}
