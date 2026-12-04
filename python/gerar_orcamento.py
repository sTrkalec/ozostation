#!/usr/bin/env python3
# =====================================================================
#  Preenche a planilha FFSW-006 BR Planilha de Orçamentos Credenciamento
#  a partir do template que fica em ~/Downloads (nome com "OF XXXXXX").
#
#  Sempre preenche as 3 linhas fixas de "Facilitação, Aceleração e
#  Participação em Times Ágeis" (códigos 5.32.1, 5.32.2, 5.32.3):
#    - Disciplina/Atividade/Descrição: lidas direto da aba "Dados" pelo
#      código (garante que o texto bate exatamente com os VLOOKUPs da
#      planilha, sem risco de aspas/acentos diferentes quebrarem a
#      fórmula — essas 3 colunas são dropdowns dependentes, e o valor
#      digitado precisa ser IDÊNTICO a um item da lista pro VLOOKUP achar).
#    - Qtd: sempre 2.
#    - Nome do Artefato/Objeto e Tarefa: número da tarefa (2º input).
#
#  Opcionalmente (--criacao/--alteracao <linguagem> <arquivo-lista>, usado
#  pelo gerar-orcamento.sh no modo completo) também preenche linhas de
#  Criação/Alteração por linguagem (JavaScript, Java, ...): Qtd = quantidade
#  de arquivos na lista, Nome do Artefato = a lista de arquivos (um por
#  linha), Tarefa = mesmo número de tarefa.
#
#  Toda linha escrita no Orçamento (as 3 fixas + as de Criação/Alteração)
#  também vira um grupo na aba "Artefato - Objeto": 1 linha com o código em
#  Seq, seguida de 1 linha por item (Nome do Artefato/Objeto + Tarefa) — nas
#  fixas o único "item" é o número da tarefa; nas de linguagem é cada
#  arquivo da lista.
#
#  O resto da linha (ID, Plataforma, Unidade, Descrição-Repositório,
#  USTIBB Unitário/Total) já são fórmulas no template — recalculam
#  sozinhas quando o Excel abre o arquivo.
#
#  Também marca "X" no checklist da aba VV. O padrão é perguntas 1, 2 e 3 =
#  SIM e pergunta 4 = NÃO; --vv troca as respostas e --vv-cites preenche a
#  coluna "Cite a tarefa".
#
#  IMPORTANTE — por que isso não usa openpyxl pra SALVAR:
#  Um .xlsx é um .zip cheio de XML. O openpyxl, ao salvar, reconstrói
#  esses XMLs do zero a partir do que ele entende — e esse template usa
#  um recurso (formatação condicional "x14", extLst) que o openpyxl não
#  suporta e literalmente descarta ao salvar (ele avisa isso no console:
#  "Conditional Formatting extension is not supported and will be
#  removed"). O resultado abre e parece igual, mas não é mais o mesmo
#  arquivo. Pra copiar o .xlsx original de verdade e mudar só o que
#  interessa, a gente copia o .zip inteiro sem re-serializar nada, e
#  edita apenas o texto das células-alvo dentro do XML da aba
#  "Orçamento" — todo o resto do arquivo (estilos, validação de dados,
#  formatação condicional, etc.) fica byte-a-byte igual ao original.
# =====================================================================
import argparse
import glob
import json
import os
import re
import sys
import zipfile

import openpyxl

TEMPLATE_GLOB = "FFSW-006*OF XXXXXX.xlsx"
CODIGOS_FIXOS = ["5.32.1", "5.32.2", "5.32.3"]
LINHA_INICIAL = 5  # primeira linha de dados na aba "Orçamento" (reserva: o normal é achar pelo cabeçalho)

# Códigos do catálogo (aba Dados) de Criação/Alteração por linguagem.
CODIGOS_LINGUAGEM = {
    "javascript": {"criacao": "5.10.5", "alteracao": "5.10.6"},
    "java": {"criacao": "5.10.9", "alteracao": "5.10.10"},
}

COL_DISCIPLINA = "C"
COL_ATIVIDADE = "D"
COL_DESCRICAO = "E"
COL_QTD = "I"
COL_NOME_ARTEFATO = "J"
COL_TAREFA = "M"

# aba "Dados": H=Disciplina I=Atividade K=Código L=Descrição/Artefato
COL_DADOS_DISCIPLINA = 8
COL_DADOS_ATIVIDADE = 9
COL_DADOS_CODIGO = 11
COL_DADOS_DESCRICAO = 12

NOME_ABA_ORCAMENTO = "Orçamento"
NOME_ABA_DADOS = "Dados"
NOME_ABA_VV = "VV"
NOME_ABA_ARTEFATO = "Artefato - Objeto"

COL_ARTEFATO_SEQ = "A"
COL_ARTEFATO_NOME = "B"
COL_ARTEFATO_TAREFA = "C"
LINHA_INICIAL_ARTEFATO = 2

# Aba VV: 4 perguntas, cada uma respondida com um "X" na coluna SIM, NÃO ou NA.
# O padrão de sempre é SIM, SIM, SIM, NÃO; o ozoStation pode mandar outro (--vv).
COLUNAS_VV = {"SIM": "D", "NAO": "E", "NA": "F"}
COL_VV_CITE = "G"  # "Cite a tarefa caso ..."
VV_PADRAO = ["SIM", "SIM", "SIM", "NAO"]
LINHAS_VV_RESERVA = [3, 7, 11, 15]


def _texto(valor) -> str:
    return str(valor).strip() if valor is not None else ""


def ler_layout(template_path: str) -> dict:
    """Descobre ONDE escrever, olhando os cabeçalhos do próprio modelo, em vez
    de confiar em número de linha fixo. Necessário porque o layout muda entre
    revisões: na rev 11 a aba "Artefato - Objeto" tem o cabeçalho na linha 1; na
    rev 13 ganhou um bloco no topo e o cabeçalho foi para a linha 6.

    Devolve a primeira linha de dados de "Orçamento" e de "Artefato - Objeto" e,
    da aba VV, a linha e os textos de cada uma das 4 perguntas."""
    wb = openpyxl.load_workbook(template_path, read_only=True, data_only=False)

    orcamento = LINHA_INICIAL
    for i, row in enumerate(wb[NOME_ABA_ORCAMENTO].iter_rows(min_row=1, max_row=40, max_col=4, values_only=True), 1):
        if len(row) > 2 and _texto(row[2]) == "Disciplina":
            orcamento = i + 1
            break

    artefato = LINHA_INICIAL_ARTEFATO
    for i, row in enumerate(wb[NOME_ABA_ARTEFATO].iter_rows(min_row=1, max_row=40, max_col=2, values_only=True), 1):
        if row and _texto(row[0]) == "Seq":
            artefato = i + 1
            break

    linhas = list(wb[NOME_ABA_VV].iter_rows(min_row=1, max_row=40, max_col=8, values_only=True))
    vv = []
    for i, row in enumerate(linhas, 1):
        m = re.match(r"\s*([1-4])\)\s*(.*)", _texto(row[1]) if len(row) > 1 else "", re.S)
        if not m:
            continue
        acima = linhas[i - 2] if i >= 2 else ()
        abaixo = linhas[i] if i < len(linhas) else ()
        vv.append(
            {
                "numero": int(m.group(1)),
                "linha": i,
                "pergunta": m.group(2).strip(),
                "aplicavel": _texto(acima[1]) if len(acima) > 1 else "",
                "nota": _texto(abaixo[2]) if len(abaixo) > 2 else "",
                "rotulo_cite": _texto(acima[6]) if len(acima) > 6 else "",
            }
        )
    wb.close()
    vv.sort(key=lambda p: p["numero"])
    if [p["numero"] for p in vv] != [1, 2, 3, 4]:
        vv = [
            {"numero": n + 1, "linha": linha, "pergunta": "", "aplicavel": "", "nota": "", "rotulo_cite": ""}
            for n, linha in enumerate(LINHAS_VV_RESERVA)
        ]
    return {"orcamento": orcamento, "artefato": artefato, "vv": vv}


def ler_catalogo_completo(template_path: str) -> list:
    """Todos os itens da aba Dados (o catálogo de serviços), para a busca do ozoStation."""
    wb = openpyxl.load_workbook(template_path, read_only=True, data_only=True)
    itens = []
    for row in wb[NOME_ABA_DADOS].iter_rows(min_row=2, max_col=15, values_only=True):
        if len(row) < 12 or not _texto(row[COL_DADOS_CODIGO - 1]):
            continue
        itens.append(
            {
                "codigo": _texto(row[COL_DADOS_CODIGO - 1]),
                "disciplina": _texto(row[COL_DADOS_DISCIPLINA - 1]),
                "atividade": _texto(row[COL_DADOS_ATIVIDADE - 1]),
                "plataforma": _texto(row[9]),
                "descricao": _texto(row[COL_DADOS_DESCRICAO - 1]),
                "unidade": _texto(row[12]) if len(row) > 12 else "",
                "ustibb": _texto(row[13]) if len(row) > 13 else "",
                "detalhe": _texto(row[14])[:900] if len(row) > 14 else "",
            }
        )
    wb.close()
    return itens


def achar_template(downloads_dir: str) -> str:
    candidatos = glob.glob(os.path.join(downloads_dir, TEMPLATE_GLOB))
    if not candidatos:
        sys.exit(f"Não achei o template em {downloads_dir!r} (esperado algo como '{TEMPLATE_GLOB}')")
    return max(candidatos, key=os.path.getmtime)


def buscar_linhas_dados(template_path: str, codigos):
    """Lê Disciplina/Atividade/Descrição direto da aba Dados pelo código (só leitura,
    não salva nada com openpyxl — evita o problema de fidelidade do arquivo)."""
    wb = openpyxl.load_workbook(template_path, read_only=True, data_only=False)
    ws_dados = wb[NOME_ABA_DADOS]
    encontrados = {}
    faltando = set(codigos)
    for row in ws_dados.iter_rows(min_row=2):
        codigo = row[COL_DADOS_CODIGO - 1].value
        if codigo in faltando:
            encontrados[codigo] = {
                "disciplina": row[COL_DADOS_DISCIPLINA - 1].value,
                "atividade": row[COL_DADOS_ATIVIDADE - 1].value,
                "descricao": row[COL_DADOS_DESCRICAO - 1].value,
            }
            faltando.discard(codigo)
            if not faltando:
                break
    wb.close()
    if faltando:
        sys.exit(f"Não achei na aba 'Dados' os códigos: {sorted(faltando)}")
    return encontrados


def resolver_caminho_da_aba(zf: zipfile.ZipFile, nome_aba: str) -> str:
    """Resolve 'Orçamento' -> 'xl/worksheets/sheetN.xml' lendo workbook.xml + rels,
    em vez de fixar o nome do arquivo na mão (o template pode mudar a ordem das abas)."""
    workbook_xml = zf.read("xl/workbook.xml").decode("utf-8")
    m = re.search(rf'<sheet name="{re.escape(nome_aba)}"[^>]*r:id="(rId\d+)"', workbook_xml)
    if not m:
        sys.exit(f"Não achei a aba {nome_aba!r} em xl/workbook.xml")
    r_id = m.group(1)

    rels_xml = zf.read("xl/_rels/workbook.xml.rels").decode("utf-8")
    m = re.search(rf'<Relationship Id="{r_id}"[^>]*Target="([^"]+)"', rels_xml)
    if not m:
        sys.exit(f"Não achei o relationship {r_id!r} em workbook.xml.rels")
    return "xl/" + m.group(1)


def set_text_cell(xml: str, ref: str, texto: str) -> str:
    escapado = texto.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    padrao = re.compile(r'<c r="%s"([^>/]*)/>' % re.escape(ref))

    def repl(m):
        attrs = m.group(1)
        return f'<c r="{ref}"{attrs} t="inlineStr"><is><t xml:space="preserve">{escapado}</t></is></c>'

    nova_xml, n = padrao.subn(repl, xml)
    if n != 1:
        sys.exit(f"Esperava achar 1 célula vazia em {ref}, achei {n} — o template pode ter mudado de layout")
    return nova_xml


def set_num_cell(xml: str, ref: str, numero) -> str:
    padrao = re.compile(r'<c r="%s"([^>/]*)/>' % re.escape(ref))

    def repl(m):
        attrs = m.group(1)
        return f'<c r="{ref}"{attrs}><v>{numero}</v></c>'

    nova_xml, n = padrao.subn(repl, xml)
    if n != 1:
        sys.exit(f"Esperava achar 1 célula vazia em {ref}, achei {n} — o template pode ter mudado de layout")
    return nova_xml


def ler_lista(caminho: str):
    """Lê um arquivo de texto com 1 item por linha (usado pelo git-entregas.sh pra
    passar as listas de arquivos criados/alterados sem depender de tamanho de argv)."""
    if not caminho:
        return []
    with open(caminho, encoding="utf-8") as f:
        return [linha.rstrip("\n") for linha in f if linha.strip()]


def gerar(
    template_path: str,
    saida_path: str,
    of_numero: str,
    tarefa_numero: str,
    arquivos_por_linguagem=None,
    vv=None,
    vv_cites=None,
    linhas=None,
) -> None:
    """arquivos_por_linguagem: {"java": {"criacao": [...], "alteracao": [...]}, ...}
    vv: 4 respostas ("SIM" | "NAO" | "NA"); vv_cites: 4 textos para a coluna "Cite a tarefa".
    linhas: lista livre [{"codigo", "qtd", "itens": [...]}] na ordem em que deve sair. Quando
    vem, substitui as 3 linhas fixas + linguagens: é como o ozoStation gera para qualquer
    perfil (um UX não usa as linhas de dev)."""
    arquivos_por_linguagem = arquivos_por_linguagem or {}
    vv = list(vv or VV_PADRAO)
    vv_cites = list(vv_cites or ["", "", "", ""])
    if len(vv) != 4 or any(r not in COLUNAS_VV for r in vv) or len(vv_cites) != 4:
        sys.exit("--vv precisa de 4 respostas entre SIM, NAO e NA (ex.: SIM,SIM,SIM,NAO)")
    layout = ler_layout(template_path)

    if linhas is None:
        # Modo antigo (terminal): 3 linhas fixas + Criação/Alteração por linguagem.
        linhas = [{"codigo": c, "qtd": 2, "itens": [tarefa_numero]} for c in CODIGOS_FIXOS]
        for linguagem, grupos in arquivos_por_linguagem.items():
            if linguagem not in CODIGOS_LINGUAGEM:
                sys.exit(f"Linguagem desconhecida: {linguagem!r} (opções: {sorted(CODIGOS_LINGUAGEM)})")
            for grupo in ("criacao", "alteracao"):
                arquivos = grupos.get(grupo) or []
                if arquivos:
                    linhas.append(
                        {"codigo": CODIGOS_LINGUAGEM[linguagem][grupo], "qtd": len(arquivos), "itens": arquivos}
                    )
    for l in linhas:
        if not l.get("codigo") or not isinstance(l.get("itens"), list) or not l["itens"]:
            sys.exit("Cada linha precisa de 'codigo' e de pelo menos um item em 'itens'")
    dados_por_codigo = buscar_linhas_dados(template_path, sorted({l["codigo"] for l in linhas}))

    with zipfile.ZipFile(template_path, "r") as zin:
        caminho_orcamento = resolver_caminho_da_aba(zin, NOME_ABA_ORCAMENTO)
        caminho_vv = resolver_caminho_da_aba(zin, NOME_ABA_VV)
        caminho_artefato = resolver_caminho_da_aba(zin, NOME_ABA_ARTEFATO)
        sheet_orcamento_xml = zin.read(caminho_orcamento).decode("utf-8")
        sheet_vv_xml = zin.read(caminho_vv).decode("utf-8")
        sheet_artefato_xml = zin.read(caminho_artefato).decode("utf-8")
        workbook_xml = zin.read("xl/workbook.xml").decode("utf-8")

        linha = layout["orcamento"]

        def escrever_linha(codigo, qtd, nome_artefato):
            nonlocal sheet_orcamento_xml, linha
            dados = dados_por_codigo[codigo]
            sheet_orcamento_xml = set_text_cell(sheet_orcamento_xml, f"{COL_DISCIPLINA}{linha}", dados["disciplina"])
            sheet_orcamento_xml = set_text_cell(sheet_orcamento_xml, f"{COL_ATIVIDADE}{linha}", dados["atividade"])
            sheet_orcamento_xml = set_text_cell(sheet_orcamento_xml, f"{COL_DESCRICAO}{linha}", dados["descricao"])
            sheet_orcamento_xml = set_num_cell(sheet_orcamento_xml, f"{COL_QTD}{linha}", qtd)
            sheet_orcamento_xml = set_text_cell(sheet_orcamento_xml, f"{COL_NOME_ARTEFATO}{linha}", nome_artefato)
            sheet_orcamento_xml = set_text_cell(sheet_orcamento_xml, f"{COL_TAREFA}{linha}", tarefa_numero)
            linha += 1

        # (código, itens individuais) de cada linha escrita no Orçamento —
        # usado pra detalhar em "Artefato - Objeto" (1 linha por item, em vez
        # de tudo junto numa célula só como no Orçamento). Pras 3 linhas
        # fixas, o "item" é só o próprio número da tarefa (é isso que vai em
        # Nome do Artefato pra elas); pras linhas de Criação/Alteração por
        # linguagem, é a lista de arquivos.
        grupos_artefato = []

        for l in linhas:
            itens = [str(item) for item in l["itens"]]
            escrever_linha(l["codigo"], l.get("qtd", len(itens)), "\n".join(itens))
            grupos_artefato.append((l["codigo"], itens))

        # A 1ª linha de dados fica em branco (como sempre foi): o primeiro
        # grupo começa na seguinte.
        linha_artefato = layout["artefato"]
        for codigo, itens in grupos_artefato:
            linha_artefato += 1  # linha em branco separando os grupos
            sheet_artefato_xml = set_text_cell(sheet_artefato_xml, f"{COL_ARTEFATO_SEQ}{linha_artefato}", codigo)
            linha_artefato += 1
            for item in itens:
                sheet_artefato_xml = set_text_cell(sheet_artefato_xml, f"{COL_ARTEFATO_NOME}{linha_artefato}", item)
                sheet_artefato_xml = set_text_cell(
                    sheet_artefato_xml, f"{COL_ARTEFATO_TAREFA}{linha_artefato}", tarefa_numero
                )
                linha_artefato += 1

        for pergunta, resposta, cite in zip(layout["vv"], vv, vv_cites):
            sheet_vv_xml = set_text_cell(sheet_vv_xml, f"{COLUNAS_VV[resposta]}{pergunta['linha']}", "X")
            if cite.strip():
                sheet_vv_xml = set_text_cell(sheet_vv_xml, f"{COL_VV_CITE}{pergunta['linha']}", cite.strip())

        # Força o Excel a recalcular tudo ao abrir (os valores cacheados das
        # fórmulas de ID/Plataforma/Unidade/USTIBB e dos alertas do VV ficaram
        # desatualizados).
        if "fullCalcOnLoad" not in workbook_xml:
            workbook_xml = re.sub(r"<calcPr ", '<calcPr fullCalcOnLoad="1" ', workbook_xml, count=1)

        partes_alteradas = {
            caminho_orcamento: sheet_orcamento_xml,
            caminho_vv: sheet_vv_xml,
            caminho_artefato: sheet_artefato_xml,
            "xl/workbook.xml": workbook_xml,
        }

        os.makedirs(os.path.dirname(os.path.abspath(saida_path)), exist_ok=True)
        with zipfile.ZipFile(saida_path, "w", zipfile.ZIP_DEFLATED) as zout:
            for item in zin.infolist():
                if item.filename in partes_alteradas:
                    data = partes_alteradas[item.filename].encode("utf-8")
                else:
                    data = zin.read(item.filename)
                zout.writestr(item, data)


def main():
    # Saída sempre em UTF-8: no Windows o padrão é a codificação do console
    # (cp1252), que quebra ao imprimir os acentos e aspas do catálogo.
    for fluxo in (sys.stdout, sys.stderr):
        if hasattr(fluxo, "reconfigure"):
            fluxo.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description="Gera a planilha de orçamento preenchida a partir do template.")
    parser.add_argument("of_numero", nargs="?", help="Número da OF (ex: 1294353)")
    parser.add_argument("tarefa_numero", nargs="?", help="Número da tarefa (ex: 1567544)")
    # --- opções usadas pelo ozoStation (o uso antigo pelo terminal continua igual) ---
    parser.add_argument("--template", help="Caminho do modelo .xlsx (em vez de procurar em --downloads-dir)")
    parser.add_argument("--saida", help="Caminho completo do .xlsx a gravar (em vez de Downloads + nome padrão)")
    parser.add_argument(
        "--catalogo",
        action="store_true",
        help="Só imprime em JSON Disciplina/Atividade/Descrição dos códigos usados e as perguntas da aba VV, e sai",
    )
    parser.add_argument("--vv", default=",".join(VV_PADRAO), help="As 4 respostas da aba VV: SIM, NAO ou NA (padrão SIM,SIM,SIM,NAO)")
    parser.add_argument(
        "--linhas",
        help='Arquivo JSON com a lista livre de linhas [{"codigo","qtd","itens":[...]}]; substitui as fixas e --criacao/--alteracao',
    )
    parser.add_argument("--vv-cites", help='JSON com 4 textos para a coluna "Cite a tarefa" (vazio = não preenche)')
    parser.add_argument("--downloads-dir", default=os.path.expanduser("~/Downloads"))
    parser.add_argument(
        "--criacao",
        nargs=2,
        action="append",
        default=[],
        metavar=("LINGUAGEM", "ARQUIVO_LISTA"),
        help="Ex.: --criacao java /tmp/criados_java.txt (1 'projeto/arquivo#hash' por linha)",
    )
    parser.add_argument(
        "--alteracao",
        nargs=2,
        action="append",
        default=[],
        metavar=("LINGUAGEM", "ARQUIVO_LISTA"),
        help="Ex.: --alteracao java /tmp/alterados_java.txt (1 'projeto/arquivo#hash' por linha)",
    )
    args = parser.parse_args()

    template_path = args.template or achar_template(args.downloads_dir)

    if args.catalogo:
        codigos = list(CODIGOS_FIXOS)
        for grupos in CODIGOS_LINGUAGEM.values():
            codigos.extend(grupos.values())
        saida = {
            "codigos": buscar_linhas_dados(template_path, codigos),
            "vv": ler_layout(template_path)["vv"],
            "itens": ler_catalogo_completo(template_path),
        }
        print(json.dumps(saida, ensure_ascii=False))
        return

    if not args.of_numero or not args.tarefa_numero:
        parser.error("informe o número da OF e o número da tarefa")
    print(f"Template: {template_path}")

    if args.saida:
        saida_path = args.saida
    else:
        nome_saida = re.sub(r"OF XXXXXX", f"OF {args.of_numero}", os.path.basename(template_path))
        saida_path = os.path.join(args.downloads_dir, nome_saida)
    if os.path.abspath(saida_path) == os.path.abspath(template_path):
        sys.exit("A saída não pode ser o próprio modelo: ele seria sobrescrito.")

    arquivos_por_linguagem = {}
    for linguagem, caminho in args.criacao:
        arquivos_por_linguagem.setdefault(linguagem, {})["criacao"] = ler_lista(caminho)
    for linguagem, caminho in args.alteracao:
        arquivos_por_linguagem.setdefault(linguagem, {})["alteracao"] = ler_lista(caminho)

    gerar(
        template_path,
        saida_path,
        args.of_numero,
        args.tarefa_numero,
        arquivos_por_linguagem,
        vv=[r.strip().upper() for r in args.vv.split(",")],
        vv_cites=json.loads(args.vv_cites) if args.vv_cites else None,
        linhas=json.load(open(args.linhas, encoding="utf-8")) if args.linhas else None,
    )
    print(f"Gerado: {saida_path}")
    for linguagem, grupos in arquivos_por_linguagem.items():
        if grupos.get("criacao"):
            print(f"  Criação {linguagem}: {len(grupos['criacao'])} arquivo(s)")
        if grupos.get("alteracao"):
            print(f"  Alteração {linguagem}: {len(grupos['alteracao'])} arquivo(s)")


if __name__ == "__main__":
    main()
