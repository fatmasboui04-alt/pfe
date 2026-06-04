import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, Text, View } from "react-native";
import * as DeviceContacts from "expo-contacts";
import { Feather } from "@expo/vector-icons";

import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { FeedbackBanner } from "@/components/FeedbackBanner";
import { Input } from "@/components/Input";
import { PhoneInput } from "@/components/PhoneInput";
import {
  TUNISIA_DIAL_CODE,
  formatCurrency,
  formatContactName,
  formatPhoneDisplay,
  normalizePhone,
  sanitizeAmountInput,
  validateName,
  validateOptionalContactField,
  validateTransferAmount,
  validateTransferNote,
  validateWalletPhone,
} from "@/lib/utils";
import { bulkSendMoney, deleteContact, getContacts, getWalletSnapshot, saveContact } from "@/lib/wallet";
import { ContactRow } from "@/types";

type ImportableContact = {
  id: string;
  name: string;
  lastName: string;
  company: string;
  phoneCandidates: string[];
};

export default function ContactsScreen() {
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [contactName, setContactName] = useState("");
  const [contactLastName, setContactLastName] = useState("");
  const [contactCompany, setContactCompany] = useState("");
  const [contactPhone, setContactPhone] = useState(TUNISIA_DIAL_CODE);
  const [contactFavorite, setContactFavorite] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [savingContact, setSavingContact] = useState(false);
  const [loadingPicker, setLoadingPicker] = useState(false);
  const [editingContact, setEditingContact] = useState<ContactRow | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [sendModalOpen, setSendModalOpen] = useState(false);
  const [confirmBulkSendOpen, setConfirmBulkSendOpen] = useState(false);
  const [bulkAmount, setBulkAmount] = useState("");
  const [bulkNote, setBulkNote] = useState("");
  const [sendingBulk, setSendingBulk] = useState(false);
  const [search, setSearch] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [bulkPreviewBalance, setBulkPreviewBalance] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [importableContacts, setImportableContacts] = useState<ImportableContact[]>([]);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error" | "info";
    title: string;
    message: string;
  } | null>(null);
  const allSelected = contacts.length > 0 && selectedIds.length === contacts.length;
  const selectedContacts = contacts.filter((contact) => selectedIds.includes(contact.id));
  const filteredContacts = contacts.filter((contact) => {
    const query = search.trim().toLowerCase();
    if (favoritesOnly && !contact.favorite) {
      return false;
    }

    if (!query) {
      return true;
    }

    return [
      formatContactName(contact),
      contact.phone,
      contact.company ?? "",
    ].some((value) => value.toLowerCase().includes(query));
  });

  const loadContacts = async () => {
    const result = await getContacts();

    if (result.error) {
      setFeedback({ tone: "error", title: "Contacts error", message: result.error });
      return;
    }

    setContacts(result.items);
  };

  useEffect(() => {
    const run = async () => {
      setLoading(true);
      await loadContacts();
      setLoading(false);
    };

    void run();
  }, []);

  const resetForm = () => {
    setEditingContact(null);
    setContactName("");
    setContactLastName("");
    setContactCompany("");
    setContactPhone(TUNISIA_DIAL_CODE);
    setContactFavorite(false);
  };

  const handleOpenAdd = () => {
    resetForm();
    setFormOpen(true);
  };

  const handleSaveContact = async () => {
    const normalizedPhone = normalizePhone(contactPhone);
    const phoneError = validateWalletPhone(normalizedPhone);
    const nameError = validateName(contactName);
    const lastNameError = validateOptionalContactField(contactLastName, "Last name");
    const companyError = validateOptionalContactField(contactCompany, "Company", 60);

    if (nameError) {
      setFeedback({ tone: "error", title: "Contact error", message: nameError });
      return;
    }

    if (lastNameError) {
      setFeedback({ tone: "error", title: "Contact error", message: lastNameError });
      return;
    }

    if (companyError) {
      setFeedback({ tone: "error", title: "Contact error", message: companyError });
      return;
    }

    if (phoneError) {
      setFeedback({ tone: "error", title: "Contact error", message: phoneError });
      return;
    }

    setSavingContact(true);
    const result = await saveContact({
      name: contactName.trim(),
      phone: normalizedPhone,
      lastName: contactLastName.trim(),
      company: contactCompany.trim(),
      favorite: contactFavorite,
    });

    if (result.error) {
      setSavingContact(false);
      setFeedback({ tone: "error", title: "Contact error", message: result.error });
      return;
    }

    if (editingContact && editingContact.phone !== normalizedPhone) {
      const deleteResult = await deleteContact(editingContact.id);

      if (deleteResult.error) {
        setSavingContact(false);
        setFeedback({
          tone: "error",
          title: "Contact error",
          message: "The contact was updated, but the old phone entry could not be removed.",
        });
        return;
      }
    }

    setSavingContact(false);
    await loadContacts();
    resetForm();
    setFormOpen(false);
    setFeedback({
      tone: "success",
      title: "Saved",
      message: editingContact ? "Contact updated." : "Contact saved to your wallet.",
    });
  };

  const handleEditContact = (contact: ContactRow) => {
    setEditingContact(contact);
    setContactName(contact.name);
    setContactLastName(contact.last_name ?? "");
    setContactCompany(contact.company ?? "");
    setContactPhone(contact.phone);
    setContactFavorite(contact.favorite);
    setFormOpen(true);
  };

  const handleCloseForm = () => {
    resetForm();
    setFormOpen(false);
  };

  const toggleSelected = (contactId: string) => {
    setSelectedIds((current) =>
      current.includes(contactId) ? current.filter((id) => id !== contactId) : [...current, contactId]
    );
  };

  const handleStartSelection = (contactId: string) => {
    setSelectionMode(true);
    setSelectedIds((current) => (current.includes(contactId) ? current : [...current, contactId]));
  };

  const clearSelection = () => {
    setSelectionMode(false);
    setSelectedIds([]);
  };

  const handleToggleAll = () => {
    if (allSelected) {
      setSelectedIds([]);
      return;
    }

    setSelectedIds(contacts.map((contact) => contact.id));
  };

  const handleDeleteContact = async (contact: ContactRow) => {
    Alert.alert("Delete contact", `Remove ${formatContactName(contact)} from your contacts?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setDeletingId(contact.id);
          const result = await deleteContact(contact.id);
          setDeletingId(null);

          if (result.error) {
            Alert.alert("Contact error", result.error);
            return;
          }

          if (editingContact?.id === contact.id) {
            handleCloseForm();
          }

          await loadContacts();
        },
      },
    ]);
  };

  const handleDeleteSelected = async () => {
    Alert.alert(
      "Delete contacts",
      `Remove ${selectedContacts.length} selected contact${selectedContacts.length > 1 ? "s" : ""}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setBulkDeleting(true);

            for (const contact of selectedContacts) {
              const result = await deleteContact(contact.id);
              if (result.error) {
                setBulkDeleting(false);
                setFeedback({ tone: "error", title: "Contact error", message: result.error });
                return;
              }
            }

            setBulkDeleting(false);
            clearSelection();
            await loadContacts();
          },
        },
      ]
    );
  };

  const handleBulkSend = async () => {
    const amountError = validateTransferAmount(bulkAmount);
    const noteError = validateTransferNote(bulkNote);

    if (amountError) {
      setFeedback({ tone: "error", title: "Amount error", message: amountError });
      return;
    }

    if (noteError) {
      setFeedback({ tone: "error", title: "Note error", message: noteError });
      return;
    }

    const amountPerContact = Number(bulkAmount);
    const totalAmount = amountPerContact * selectedContacts.length;
    const wallet = await getWalletSnapshot();

    if (wallet.error) {
      setFeedback({ tone: "error", title: "Wallet error", message: wallet.error });
      return;
    }

    if ((wallet.balance ?? 0) < totalAmount) {
      setFeedback({
        tone: "error",
        title: "Insufficient balance",
        message: `You need ${formatCurrency(totalAmount)} to send ${formatCurrency(amountPerContact)} to ${selectedContacts.length} contacts.`,
      });
      return;
    }

    setBulkPreviewBalance((wallet.balance ?? 0) - totalAmount);
    setSendModalOpen(false);
    setConfirmBulkSendOpen(true);
  };

  const handleConfirmBulkSend = async () => {
    const amountPerContact = Number(bulkAmount);
    const cleanedBulkNote = bulkNote.trim();

    setSendingBulk(true);
    const result = await bulkSendMoney({
      recipientPhones: selectedContacts.map((contact) => contact.phone),
      amount: amountPerContact,
      note: cleanedBulkNote || `Bulk send to ${selectedContacts.length} contacts`,
    });
    setSendingBulk(false);

    if (result.error) {
      setFeedback({ tone: "error", title: "Bulk send failed", message: result.error });
      return;
    }

    setConfirmBulkSendOpen(false);
    setSendModalOpen(false);
    setBulkAmount("");
    setBulkNote("");
    setBulkPreviewBalance(null);
    clearSelection();
    router.replace({
      pathname: "/receipt",
      params: {
        type: "bulk",
        id: result.result?.first_transaction_id ?? "",
        amount: String(amountPerContact),
        total: String(result.result?.total_amount ?? amountPerContact * selectedContacts.length),
        count: String(result.result?.sent_count ?? selectedContacts.length),
        note: cleanedBulkNote || `Bulk send to ${selectedContacts.length} contacts`,
      },
    });
  };

  const handleOpenImportPicker = async () => {
    const permission = await DeviceContacts.requestPermissionsAsync();

    if (permission.status !== "granted") {
      setFeedback({
        tone: "info",
        title: "Contacts access needed",
        message: "Allow contacts permission to pick a phone contact.",
      });
      return;
    }

    setLoadingPicker(true);
    const result = await DeviceContacts.getContactsAsync({
      fields: [
        DeviceContacts.Fields.FirstName,
        DeviceContacts.Fields.LastName,
        DeviceContacts.Fields.PhoneNumbers,
        DeviceContacts.Fields.Company,
      ],
    });

    const cleanedContacts: ImportableContact[] = result.data.flatMap((deviceContact) => {
      const firstName = deviceContact.firstName?.trim() || deviceContact.name?.trim() || "";
      const lastName = deviceContact.lastName?.trim() || "";
      const company = deviceContact.company?.trim() || "";

      if (!firstName || !deviceContact.phoneNumbers?.length) {
        return [];
      }

      const phoneCandidates = deviceContact.phoneNumbers
        .map((entry) => entry.number?.trim() ?? "")
        .filter(Boolean);

      if (phoneCandidates.length === 0) {
        return [];
      }

      return [
        {
          id: deviceContact.id,
          name: firstName,
          lastName,
          company,
          phoneCandidates,
        },
      ];
    });

    cleanedContacts.sort((left, right) =>
      formatContactName({ name: left.name, last_name: left.lastName }).localeCompare(
        formatContactName({ name: right.name, last_name: right.lastName })
      )
    );

    setImportableContacts(cleanedContacts);
    setLoadingPicker(false);
    setPickerOpen(true);
  };

  const handlePickImportedContact = async (contact: ImportableContact) => {
    const chosenNumber = contact.phoneCandidates.find(
      (candidate) => validateWalletPhone(normalizePhone(candidate)) === null
    );

    if (!chosenNumber) {
      setFeedback({
        tone: "error",
        title: "Import error",
        message: "This phone contact does not have a valid Tunisian number in the format used by the wallet.",
      });
      return;
    }

    setSavingContact(true);
    const result = await saveContact({
      name: contact.name,
      phone: normalizePhone(chosenNumber),
      lastName: contact.lastName,
      company: contact.company,
      favorite: false,
    });
    setSavingContact(false);

    if (result.error) {
      setFeedback({ tone: "error", title: "Contact error", message: result.error });
      return;
    }

    setPickerOpen(false);
    setFormOpen(false);
    resetForm();
    await loadContacts();
    setFeedback({
      tone: "success",
      title: "Saved",
      message: `${formatContactName({ name: contact.name, last_name: contact.lastName })} was imported.`,
    });
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        className="flex-1 bg-background"
        contentContainerStyle={{ padding: 24, gap: 20, paddingBottom: 120 }}
      >
        <View className="mt-10">
          <Text className="text-sm font-semibold uppercase tracking-[3px] text-primary">
            Contacts
          </Text>
          {selectionMode ? (
            <>
              <Text className="mt-3 text-3xl font-bold text-text">
                {selectedIds.length} selected
              </Text>
              <Text className="mt-3 text-sm leading-6 text-muted">
                Tap other contacts to add them, or cancel selection when you are done.
              </Text>
            </>
          ) : (
            <>
              <Text className="mt-3 text-3xl font-bold text-text">
                Save people you pay often.
              </Text>
              <Text className="mt-3 text-sm leading-6 text-muted">
                Contacts make the Send screen easier to use by showing names instead of only phone
                numbers.
              </Text>
            </>
          )}
        </View>

        {feedback ? (
          <FeedbackBanner
            message={feedback.message}
            onClose={() => setFeedback(null)}
            title={feedback.title}
            tone={feedback.tone}
          />
        ) : null}

        {!selectionMode ? (
          <View className="flex-row gap-3">
            <Card className="flex-1">
              <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
                Total
              </Text>
              <Text className="mt-3 text-2xl font-bold text-text">{contacts.length}</Text>
            </Card>
            <Card className="flex-1">
              <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
                Favorites
              </Text>
              <Text className="mt-3 text-2xl font-bold text-primary">
                {contacts.filter((contact) => contact.favorite).length}
              </Text>
            </Card>
          </View>
        ) : null}

        <Card className="gap-3">
          <View className="gap-3">
            <Input
              autoCapitalize="none"
              onChangeText={setSearch}
              placeholder="Search contacts"
              value={search}
            />
            <View className="flex-row gap-2">
              <Pressable
                className={`rounded-full px-4 py-2 ${!favoritesOnly ? "bg-primary" : "border border-border bg-background"}`}
                onPress={() => setFavoritesOnly(false)}
              >
                <Text className={`text-sm font-semibold ${!favoritesOnly ? "text-background" : "text-text"}`}>
                  All
                </Text>
              </Pressable>
              <Pressable
                className={`rounded-full px-4 py-2 ${favoritesOnly ? "bg-primary" : "border border-border bg-background"}`}
                onPress={() => setFavoritesOnly(true)}
              >
                <Text className={`text-sm font-semibold ${favoritesOnly ? "text-background" : "text-text"}`}>
                  Favorites
                </Text>
              </Pressable>
            </View>
          </View>
          {filteredContacts.length === 0 ? (
            <Text className="text-sm leading-6 text-muted">
              {loading
                ? "Loading contacts..."
                : search.trim()
                  ? "No contacts match your search."
                  : favoritesOnly
                    ? "No favorite contacts yet."
                    : "No saved contacts yet. Use the add button to create your first contact."}
            </Text>
          ) : (
            filteredContacts.map((contact) => (
              <Pressable
                className={`rounded-2xl border px-4 py-3 ${
                  selectedIds.includes(contact.id)
                    ? "border-primary bg-[#101a13]"
                    : "border-border bg-background"
                }`}
                key={contact.id}
                onLongPress={() => handleStartSelection(contact.id)}
                onPress={() => {
                  if (selectionMode) {
                    toggleSelected(contact.id);
                  }
                }}
              >
                <View className="flex-row items-start justify-between gap-3">
                  <View className="flex-1">
                    <View className="flex-row items-center gap-2">
                      {contact.favorite ? <Feather color="#00D54B" name="star" size={14} /> : null}
                      <Text className="text-base font-semibold text-text">
                        {formatContactName(contact)}
                      </Text>
                    </View>
                    <Text className="mt-1 text-sm text-muted">
                      {formatPhoneDisplay(contact.phone)}
                    </Text>
                    {contact.company?.trim() ? (
                      <Text className="mt-1 text-xs text-muted">{contact.company}</Text>
                    ) : null}
                  </View>
                  {selectionMode ? (
                    <View className="self-center h-10 w-10 items-center justify-center rounded-full">
                      <Feather
                        color={selectedIds.includes(contact.id) ? "#00D54B" : "#7A7A7A"}
                        name={selectedIds.includes(contact.id) ? "check-circle" : "circle"}
                        size={18}
                      />
                    </View>
                  ) : (
                    <Pressable
                      className="self-center h-10 w-10 items-center justify-center rounded-full"
                      onPress={() => handleEditContact(contact)}
                    >
                      <Feather color="#00D54B" name="edit-2" size={18} />
                    </Pressable>
                  )}
                </View>
              </Pressable>
            ))
          )}
        </Card>
      </ScrollView>

      <Pressable
        className={`absolute bottom-8 right-6 h-14 w-14 items-center justify-center rounded-[20px] bg-primary ${selectionMode ? "opacity-0" : ""}`}
        onPress={handleOpenAdd}
        disabled={selectionMode}
      >
        <Text className="text-3xl font-bold text-background">+</Text>
      </Pressable>

      {selectionMode ? (
        <View className="absolute bottom-6 left-6 right-6 flex-row items-center justify-between rounded-[26px] border border-border bg-card px-5 py-4">
          <Pressable className="items-center gap-2" onPress={clearSelection}>
            <Feather color="#A0A0A0" name="x" size={20} />
            <Text className="text-xs font-semibold text-text">Cancel</Text>
          </Pressable>

          <Pressable className="items-center gap-2" onPress={handleToggleAll}>
            <Feather color={allSelected ? "#00D54B" : "#A0A0A0"} name={allSelected ? "check-circle" : "circle"} size={20} />
            <Text className="text-xs font-semibold text-text">All</Text>
          </Pressable>

          <Pressable
            className="items-center gap-2"
            disabled={bulkDeleting || selectedContacts.length === 0}
            onPress={handleDeleteSelected}
          >
            <Feather color={selectedContacts.length === 0 ? "#7A7A7A" : "#FF6B6B"} name="trash-2" size={20} />
            <Text className="text-xs font-semibold text-text">Delete</Text>
          </Pressable>

          <Pressable
            className="items-center gap-2"
            disabled={selectedContacts.length === 0}
            onPress={() => setSendModalOpen(true)}
          >
            <Feather color={selectedContacts.length === 0 ? "#7A7A7A" : "#00D54B"} name="send" size={20} />
            <Text className="text-xs font-semibold text-text">Send</Text>
          </Pressable>
        </View>
      ) : null}

      <Modal animationType="slide" onRequestClose={handleCloseForm} transparent visible={formOpen}>
        <View className="flex-1 justify-end bg-black/70">
          <View className="rounded-t-[32px] bg-background px-6 pb-10 pt-6">
            <View className="flex-row items-center justify-between">
              <Text className="text-xl font-bold text-text">
                {editingContact ? "Edit contact" : "Add contact"}
              </Text>
              <Pressable onPress={handleCloseForm}>
                <Text className="text-sm font-semibold text-primary">Close</Text>
              </Pressable>
            </View>

            <ScrollView className="mt-6" contentContainerStyle={{ gap: 16 }}>
              <Button onPress={handleOpenImportPicker} title="Import from phone" variant="ghost" />

              <View>
                <Text className="mb-2 text-sm font-semibold text-text">First name</Text>
                <Input
                  autoCapitalize="words"
                  onChangeText={setContactName}
                  placeholder="Sarra"
                  value={contactName}
                />
              </View>

              <View>
                <Text className="mb-2 text-sm font-semibold text-text">Phone number</Text>
                <PhoneInput autoComplete="tel" onChangeText={setContactPhone} value={contactPhone} />
              </View>

              <View>
                <Text className="mb-2 text-sm font-semibold text-text">Last name</Text>
                <Input
                  autoCapitalize="words"
                  onChangeText={setContactLastName}
                  placeholder="Ben Ali"
                  value={contactLastName}
                />
                <Text className="mt-2 text-xs leading-5 text-muted">Optional</Text>
              </View>

              <View>
                <Text className="mb-2 text-sm font-semibold text-text">Company</Text>
                <Input
                  autoCapitalize="words"
                  onChangeText={setContactCompany}
                  placeholder="Festival Team"
                  value={contactCompany}
                />
                <Text className="mt-2 text-xs leading-5 text-muted">Optional</Text>
              </View>

              <Pressable
                className="flex-row items-center gap-3 rounded-2xl border border-border bg-card px-4 py-4"
                onPress={() => setContactFavorite((value) => !value)}
              >
                <Feather color={contactFavorite ? "#00D54B" : "#A0A0A0"} name={contactFavorite ? "star" : "star"} size={18} />
                <Text className="text-sm font-semibold text-text">
                  {contactFavorite ? "Favorite contact" : "Mark as favorite"}
                </Text>
              </Pressable>

              <Button
                isLoading={savingContact}
                onPress={handleSaveContact}
                title={editingContact ? "Update contact" : "Save contact"}
              />
              {editingContact ? (
                <Button
                  isLoading={deletingId === editingContact.id}
                  onPress={() => handleDeleteContact(editingContact)}
                  title="Delete contact"
                  variant="danger"
                />
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        onRequestClose={() => setPickerOpen(false)}
        transparent
        visible={pickerOpen}
      >
        <View className="flex-1 justify-end bg-black/70">
          <View className="rounded-t-[32px] bg-background px-6 pb-10 pt-6">
            <View className="flex-row items-center justify-between">
              <Text className="text-xl font-bold text-text">Pick a phone contact</Text>
              <Pressable onPress={() => setPickerOpen(false)}>
                <Text className="text-sm font-semibold text-primary">Close</Text>
              </Pressable>
            </View>

            <ScrollView className="mt-6" contentContainerStyle={{ gap: 12 }}>
              {loadingPicker ? (
                <Text className="text-sm leading-6 text-muted">Loading phone contacts...</Text>
              ) : importableContacts.length === 0 ? (
                <Text className="text-sm leading-6 text-muted">
                  No importable contacts found with a valid Tunisian phone number.
                </Text>
              ) : (
                importableContacts.map((contact) => (
                  <Pressable
                    className="rounded-2xl border border-border bg-card px-4 py-3"
                    key={contact.id}
                    onPress={() => handlePickImportedContact(contact)}
                  >
                    <Text className="text-base font-semibold text-text">
                      {formatContactName({
                        name: contact.name,
                        last_name: contact.lastName,
                      })}
                    </Text>
                    <Text className="mt-1 text-sm text-muted">
                      {contact.phoneCandidates.length > 1
                        ? `${contact.phoneCandidates.length} phone numbers`
                        : formatPhoneDisplay(contact.phoneCandidates[0])}
                    </Text>
                    {contact.company ? (
                      <Text className="mt-1 text-xs text-muted">{contact.company}</Text>
                    ) : null}
                    <Text className="mt-1 text-xs text-muted">
                      Tap to import the first valid Tunisian number.
                    </Text>
                  </Pressable>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="slide"
        onRequestClose={() => setSendModalOpen(false)}
        transparent
        visible={sendModalOpen}
      >
        <View className="flex-1 justify-end bg-black/70">
          <View className="rounded-t-[32px] bg-background px-6 pb-10 pt-6">
            <View className="flex-row items-center justify-between">
              <Text className="text-xl font-bold text-text">Send to selected</Text>
              <Pressable onPress={() => setSendModalOpen(false)}>
                <Text className="text-sm font-semibold text-primary">Close</Text>
              </Pressable>
            </View>

            <ScrollView className="mt-6" contentContainerStyle={{ gap: 16 }}>
              <View className="rounded-2xl border border-[#163321] bg-[#101a13] px-4 py-4">
                <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
                  Selected contacts
                </Text>
                <Text className="mt-2 text-lg font-semibold text-text">{selectedContacts.length}</Text>
              </View>

              <View className="rounded-2xl border border-border bg-card px-4 py-4">
                <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">
                  Recipients
                </Text>
                <View className="mt-2 gap-2">
                  {selectedContacts.slice(0, 5).map((contact) => (
                    <Text className="text-sm text-text" key={contact.id}>
                      {formatContactName(contact)}
                    </Text>
                  ))}
                  {selectedContacts.length > 5 ? (
                    <Text className="text-sm text-muted">
                      +{selectedContacts.length - 5} more
                    </Text>
                  ) : null}
                </View>
              </View>

              <View>
                <Text className="mb-2 text-sm font-semibold text-text">Amount per contact (TND)</Text>
                <Input
                  keyboardType="numeric"
                  onChangeText={(value) => setBulkAmount(sanitizeAmountInput(value))}
                  placeholder="10"
                  value={bulkAmount}
                />
                <Text className="mt-2 text-xs leading-5 text-muted">
                  The same amount will be sent to each selected contact.
                </Text>
              </View>

              <View>
                <Text className="mb-2 text-sm font-semibold text-text">Note</Text>
                <Input
                  autoCapitalize="sentences"
                  onChangeText={setBulkNote}
                  placeholder="Group payout, event refunds..."
                  value={bulkNote}
                />
                <Text className="mt-2 text-xs leading-5 text-muted">
                  Optional. The same note will be saved on each transaction.
                </Text>
              </View>

              <View className="rounded-2xl border border-border bg-card px-4 py-4">
                <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Total debit</Text>
                <Text className="mt-2 text-lg font-semibold text-text">
                  {bulkAmount ? formatCurrency(Number(bulkAmount || "0") * selectedContacts.length) : "Enter an amount"}
                </Text>
              </View>

              <Button onPress={handleBulkSend} title="Review bulk send" />
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => setConfirmBulkSendOpen(false)}
        transparent
        visible={confirmBulkSendOpen}
      >
        <View className="flex-1 items-center justify-center bg-black/70 px-6">
          <Card className="w-full max-w-[380px] gap-5">
            <View>
              <Text className="text-sm font-semibold uppercase tracking-[3px] text-primary">
                Confirm bulk send
              </Text>
              <Text className="mt-3 text-2xl font-bold text-text">
                {selectedContacts.length} recipients
              </Text>
            </View>

            <View className="rounded-2xl border border-border bg-background px-4 py-4">
              <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Amount each</Text>
              <Text className="mt-2 text-lg font-semibold text-text">
                {formatCurrency(Number(bulkAmount || "0"))}
              </Text>
            </View>

            <View className="rounded-2xl border border-border bg-background px-4 py-4">
              <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Total debit</Text>
              <Text className="mt-2 text-lg font-semibold text-text">
                {formatCurrency(Number(bulkAmount || "0") * selectedContacts.length)}
              </Text>
            </View>

            <View className="rounded-2xl border border-border bg-background px-4 py-4">
              <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Remaining balance</Text>
              <Text className="mt-2 text-lg font-semibold text-text">
                {bulkPreviewBalance === null ? "Not available" : formatCurrency(bulkPreviewBalance)}
              </Text>
            </View>

            {bulkNote.trim() ? (
              <View className="rounded-2xl border border-border bg-background px-4 py-4">
                <Text className="text-xs font-semibold uppercase tracking-[2px] text-muted">Note</Text>
                <Text className="mt-2 text-base font-semibold text-text">{bulkNote.trim()}</Text>
              </View>
            ) : null}

            <View className="gap-3">
              {selectedContacts.slice(0, 5).map((contact) => (
                <View
                  className="rounded-2xl border border-border bg-background px-4 py-3"
                  key={contact.id}
                >
                  <Text className="text-sm font-semibold text-text">{formatContactName(contact)}</Text>
                  <Text className="mt-1 text-xs text-muted">{formatPhoneDisplay(contact.phone)}</Text>
                </View>
              ))}
              {selectedContacts.length > 5 ? (
                <Text className="text-sm text-muted">+{selectedContacts.length - 5} more</Text>
              ) : null}
            </View>

            <View className="gap-3">
              <Button isLoading={sendingBulk} onPress={handleConfirmBulkSend} title="Send now" />
              <Button onPress={() => setConfirmBulkSendOpen(false)} title="Back" variant="ghost" />
            </View>
          </Card>
        </View>
      </Modal>
    </View>
  );
}
