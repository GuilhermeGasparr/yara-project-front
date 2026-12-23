import { PickerField, TextField } from "@/components/newNotification/FormField";
import { MUNICIPIOS_CEARA } from "@/components/newNotification/constants";
import { Colors, FontSize, Radius, Spacing } from "@/constants/theme";
import type { DadosUBS } from "@/services/CmService";
import { criarUbsVE, listarDadosUbsVE } from "@/services/VeService";
import { normalizar } from "@/utils/filtros";
import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

// ─── Success overlay ──────────────────────────────────────────────────────────

function SuccessOverlay({
  nome,
  municipio,
  onDone,
  onAnother,
}: {
  nome: string;
  municipio: string;
  onDone: () => void;
  onAnother: () => void;
}) {
  const scale = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        bounciness: 12,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  }, [scale, opacity]);

  return (
    <Animated.View style={[styles.successOverlay, { opacity }]}>
      <Animated.View style={[styles.successBox, { transform: [{ scale }] }]}>
        <Text style={styles.successEmoji}>✓</Text>
        <Text style={styles.successTitle}>UBS cadastrada!</Text>
        <Text style={styles.successSub}>
          A UBS <Text style={{ fontWeight: "700" }}>{nome}</Text> foi cadastrada
          em {municipio}.
        </Text>
        <TouchableOpacity
          style={styles.successBtn}
          onPress={onDone}
          activeOpacity={0.85}
        >
          <Text style={styles.successBtnText}>Concluir</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.successBtnOutline}
          onPress={onAnother}
          activeOpacity={0.8}
        >
          <Text style={styles.successBtnOutlineText}>Cadastrar outra UBS</Text>
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
}

// ─── Lista de UBS cadastradas ─────────────────────────────────────────────────

// Evita desenhar milhares de linhas de uma vez; a busca percorre a lista toda
const LIMITE_VISIVEL = 50;

interface ListaUbsProps {
  ubs: DadosUBS[];
  carregando: boolean;
  erro: string | null;
  onRetry: () => void;
}

function ListaUbs({ ubs, carregando, erro, onRetry }: ListaUbsProps) {
  const [busca, setBusca] = useState("");

  const encontradas = useMemo(() => {
    const termo = normalizar(busca);
    return termo ? ubs.filter((u) => normalizar(u.nome).includes(termo)) : ubs;
  }, [ubs, busca]);

  const visiveis = encontradas.slice(0, LIMITE_VISIVEL);

  if (carregando) {
    return (
      <View style={styles.listSection}>
        <Text style={styles.sectionLabel}>UBS cadastradas</Text>
        <ActivityIndicator color={Colors.teal600} size="small" />
      </View>
    );
  }

  if (erro) {
    return (
      <View style={styles.listSection}>
        <Text style={styles.sectionLabel}>UBS cadastradas</Text>
        <View style={styles.listError}>
          <Text style={styles.listErrorText}>{erro}</Text>
          <TouchableOpacity onPress={onRetry} hitSlop={8}>
            <Text style={styles.listRetryText}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.listSection}>
      <Text style={styles.sectionLabel}>UBS cadastradas ({ubs.length})</Text>

      {ubs.length === 0 ? (
        <Text style={styles.listEmpty}>Nenhuma UBS cadastrada.</Text>
      ) : (
        <>
          <View style={styles.searchBox}>
            <Text style={styles.searchIcon}>⌕</Text>
            <TextInput
              value={busca}
              onChangeText={setBusca}
              placeholder="Buscar UBS pelo nome..."
              placeholderTextColor={Colors.gray400}
              autoCorrect={false}
              style={styles.searchInput}
            />
            {busca.length > 0 && (
              <TouchableOpacity
                onPress={() => setBusca("")}
                hitSlop={8}
                accessibilityLabel="Limpar busca"
              >
                <Text style={styles.clearSearch}>×</Text>
              </TouchableOpacity>
            )}
          </View>

          {encontradas.length === 0 ? (
            <Text style={styles.listEmpty}>Nenhuma UBS encontrada.</Text>
          ) : (
            <View style={styles.listCard}>
              {visiveis.map((u, i) => (
                <View
                  key={u.id}
                  style={[styles.listItem, i > 0 && styles.listItemDivider]}
                >
                  <Text style={styles.listItemName}>{u.nome}</Text>
                  <Text style={styles.listItemCity}>{u.municipio}</Text>
                </View>
              ))}
            </View>
          )}

          {encontradas.length > LIMITE_VISIVEL && (
            <Text style={styles.listHint}>
              Mostrando {LIMITE_VISIVEL} de {encontradas.length}. Use a busca
              para refinar.
            </Text>
          )}
        </>
      )}
    </View>
  );
}

// ─── Tela principal ───────────────────────────────────────────────────────────

interface FormErrors {
  nome?: string;
  municipio?: string;
}

export default function CreateUbsScreen() {
  const [nome, setNome] = useState("");
  const [municipio, setMunicipio] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  // Exibido na tela porque Alert.alert não funciona na versão web
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  // UBS já cadastradas, exibidas abaixo do formulário
  const [listaUbs, setListaUbs] = useState<DadosUBS[]>([]);
  const [carregandoUbs, setCarregandoUbs] = useState(true);
  const [erroUbs, setErroUbs] = useState<string | null>(null);

  async function carregarUbs() {
    setCarregandoUbs(true);
    setErroUbs(null);
    try {
      setListaUbs(await listarDadosUbsVE());
    } catch (err) {
      setErroUbs(
        err instanceof Error ? err.message : "Erro ao carregar as UBS.",
      );
    } finally {
      setCarregandoUbs(false);
    }
  }

  useEffect(() => {
    carregarUbs();
  }, []);

  function handleChangeNome(valor: string) {
    setNome(valor);
    setErroEnvio(null);
    if (valor.trim()) setErrors((prev) => ({ ...prev, nome: undefined }));
  }

  function handleSelectMunicipio(valor: string) {
    setMunicipio(valor);
    setErroEnvio(null);
    setErrors((prev) => ({ ...prev, municipio: undefined }));
  }

  async function handleSubmit() {
    const errs: FormErrors = {};
    if (!nome.trim()) errs.nome = "Nome da UBS obrigatório.";
    if (!municipio) errs.municipio = "Selecione o município.";

    setErrors(errs);
    setErroEnvio(null);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    try {
      await criarUbsVE({ nome: nome.trim(), municipio });
      setSuccess(true);
      // Sem await: uma falha na recarga não pode parecer falha no cadastro
      carregarUbs();
    } catch (err) {
      setErroEnvio(
        err instanceof Error ? err.message : "Erro ao cadastrar a UBS.",
      );
    } finally {
      setLoading(false);
    }
  }

  function resetForm() {
    setNome("");
    setMunicipio("");
    setErrors({});
    setErroEnvio(null);
    setSuccess(false);
  }

  // Sem histórico (ex.: página recarregada nesta tela) volta para a home do VE
  function voltarInicio() {
    if (router.canGoBack()) router.back();
    else router.replace("/estadual");
  }

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.teal600} />

      {/* Topbar */}
      <View style={styles.topbar}>
        <TouchableOpacity
          onPress={voltarInicio}
          style={styles.backBtn}
          hitSlop={12}
        >
          <View style={styles.backArrow} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.topbarSub}>Vigilância Estadual</Text>
          <Text style={styles.topbarTitle}>Nova UBS</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.infoCard}>
            <Text style={styles.infoEmoji}>🏥</Text>
            <Text style={styles.infoText}>
              Cadastre uma nova Unidade Básica de Saúde. Ela ficará disponível
              para o Vigilante Municipal do município criar a conta de acesso.
            </Text>
          </View>

          <Text style={styles.sectionLabel}>Informações da UBS</Text>

          <TextField
            label="Nome da UBS *"
            value={nome}
            onChangeText={handleChangeNome}
            placeholder="Digite o nome da UBS"
            autoCapitalize="words"
            autoCorrect={false}
            error={errors.nome}
          />

          <PickerField
            label="Município *"
            searchable
            options={MUNICIPIOS_CEARA}
            value={municipio}
            onSelect={handleSelectMunicipio}
            placeholder="Selecione o município..."
            error={errors.municipio}
          />

          {!!erroEnvio && (
            <Text style={styles.submitError}>⚠ {erroEnvio}</Text>
          )}

          <TouchableOpacity
            style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
            onPress={handleSubmit}
            disabled={loading}
            activeOpacity={0.88}
          >
            {loading ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <Text style={styles.submitBtnText}>Cadastrar UBS</Text>
            )}
          </TouchableOpacity>

          <ListaUbs
            ubs={listaUbs}
            carregando={carregandoUbs}
            erro={erroUbs}
            onRetry={carregarUbs}
          />

          <View style={{ height: Spacing.xxl * 2 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {success && (
        <SuccessOverlay
          nome={nome.trim()}
          municipio={municipio}
          onDone={() => {
            resetForm();
            voltarInicio();
          }}
          onAnother={resetForm}
        />
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },

  topbar: {
    backgroundColor: Colors.teal600,
    paddingTop: 52,
    paddingBottom: Spacing.md,
    paddingHorizontal: Spacing.lg,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: Spacing.md,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  backArrow: {
    width: 9,
    height: 9,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    borderColor: Colors.white,
    transform: [{ rotate: "45deg" }, { translateX: 2 }],
  },
  topbarSub: {
    fontSize: FontSize.xs,
    color: "rgba(255,255,255,0.7)",
    fontWeight: "500",
  },
  topbarTitle: {
    fontSize: FontSize.lg,
    fontWeight: "700",
    color: Colors.white,
  },

  scroll: { flex: 1 },
  content: { padding: Spacing.lg },

  infoCard: {
    flexDirection: "row",
    gap: Spacing.sm,
    alignItems: "flex-start",
    backgroundColor: Colors.teal50,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    borderLeftWidth: 3,
    borderLeftColor: Colors.teal400,
  },
  infoEmoji: { fontSize: 16, flexShrink: 0 },
  infoText: {
    flex: 1,
    fontSize: FontSize.sm,
    color: Colors.teal800,
    lineHeight: 20,
  },

  sectionLabel: {
    fontSize: FontSize.xs,
    fontWeight: "700",
    color: Colors.gray400,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: Spacing.sm,
    marginTop: Spacing.sm,
  },

  submitError: {
    fontSize: FontSize.sm,
    color: Colors.red400,
    textAlign: "center",
    marginBottom: Spacing.md,
  },
  submitBtn: {
    backgroundColor: Colors.teal600,
    borderRadius: Radius.sm,
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
    shadowColor: Colors.teal800,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },
  submitBtnDisabled: { opacity: 0.65 },
  submitBtnText: {
    fontSize: FontSize.md,
    fontWeight: "700",
    color: Colors.white,
    letterSpacing: 0.2,
  },

  listSection: { marginTop: Spacing.xl },
  searchBox: {
    minHeight: 48,
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: "rgba(15,110,86,0.1)",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.md,
  },
  searchIcon: {
    fontSize: 22,
    color: Colors.gray400,
    marginRight: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: FontSize.sm,
    color: Colors.gray900,
  },
  clearSearch: {
    fontSize: 24,
    color: Colors.gray400,
    paddingLeft: Spacing.sm,
  },
  listCard: {
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: "rgba(15,110,86,0.1)",
    overflow: "hidden",
  },
  listItem: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    gap: 2,
  },
  listItemDivider: { borderTopWidth: 1, borderTopColor: Colors.gray100 },
  listItemName: {
    fontSize: FontSize.base,
    fontWeight: "600",
    color: Colors.gray900,
  },
  listItemCity: { fontSize: FontSize.sm, color: Colors.gray400 },
  listEmpty: {
    padding: Spacing.md,
    fontSize: FontSize.sm,
    color: Colors.gray400,
    textAlign: "center",
  },
  listHint: {
    marginTop: Spacing.sm,
    fontSize: FontSize.xs,
    color: Colors.gray400,
    textAlign: "center",
  },
  listError: {
    borderWidth: 1.5,
    borderColor: Colors.red400,
    borderRadius: Radius.sm,
    backgroundColor: Colors.white,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  listErrorText: { fontSize: FontSize.sm, color: Colors.red400 },
  listRetryText: {
    fontSize: FontSize.sm,
    fontWeight: "700",
    color: Colors.teal600,
  },

  successOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(4,52,44,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing.xl,
  },
  successBox: {
    backgroundColor: Colors.white,
    borderRadius: 24,
    padding: Spacing.xl,
    alignItems: "center",
    gap: Spacing.md,
    width: "100%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 16,
  },
  successEmoji: {
    fontSize: 40,
    width: 80,
    height: 80,
    textAlign: "center",
    lineHeight: 80,
    backgroundColor: Colors.teal50,
    borderRadius: 40,
    color: Colors.teal600,
    fontWeight: "700",
    overflow: "hidden",
  },
  successTitle: {
    fontSize: FontSize.xl,
    fontWeight: "700",
    color: Colors.gray900,
  },
  successSub: {
    fontSize: FontSize.sm,
    color: Colors.gray400,
    textAlign: "center",
    lineHeight: 22,
  },
  successBtn: {
    width: "100%",
    backgroundColor: Colors.teal600,
    borderRadius: Radius.sm,
    paddingVertical: 14,
    alignItems: "center",
  },
  successBtnText: {
    fontSize: FontSize.base,
    fontWeight: "700",
    color: Colors.white,
  },
  successBtnOutline: {
    width: "100%",
    borderWidth: 1.5,
    borderColor: Colors.teal600,
    borderRadius: Radius.sm,
    paddingVertical: 13,
    alignItems: "center",
  },
  successBtnOutlineText: {
    fontSize: FontSize.base,
    fontWeight: "600",
    color: Colors.teal600,
  },
});
