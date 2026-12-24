# rexport.R ― アプリの解析を、R の標準の関数で計算し直すスクリプト（.R）を作る
#   Excel ブックと同じく「計算の確かめ」のためのもの。スクリプトと「解析用データ.csv」を同じフォルダーに置いて実行する。
#   データの前処理（選択肢のまとめ・絞り込み・尺度得点）も、スクリプトの中に R のコードとして書く。
#   数値の列は、アプリが直した値（「40分」→ 40 など）を「列番号_数値」の列としてデータに足す。

rx_s <- function(x) encodeString(enc2utf8(as.character(x)), quote = "\"")
rx_vec <- function(x) if (length(x) == 1) rx_s(x) else paste0("c(", paste(vapply(x, rx_s, ""), collapse = ", "), ")")
rx_map <- function(cats) paste0("list(", paste(vapply(cats, function(c) paste0(rx_s(c$label), " = ", rx_vec(unlist(c$values))), ""), collapse = ", "), ")")
rx_cmt <- function(x) gsub("[\r\n]+", " ", as.character(x))
# 配点を変えた設問は、score() に点を渡す（既定の「先頭を高い点」なら何も足さない）
rx_pts <- function(s) if (is.null(s[["points"]]) && is.null(s$pointsList)) "" else paste0(", c(", paste(fmt_pts(lev_points(s, unique(slot_labels(s)), if (is.null(s[["points"]])) 1 else NULL)), collapse = ", "), ")")

# 変数を作るコード。名前 nm のベクトルを作る（順序の得点が要るときは score = TRUE）
rx_var <- function(nm, s, score = FALSE, numcols) {
  if (is.null(s)) return(character(0))
  lab <- paste0("  # ", rx_cmt(s$label))
  if (identical(s$type, "numeric")) {
    numcols[[as.character(s$col)]] <- s
    return(c(lab, sprintf(tr_("  %s <- as.numeric(dd[[\"%d_数値\"]])"), nm, as.integer(s$col))))
  }
  if (identical(s$type, "multi")) return(c(lab, sprintf("  %s <- multi_mat(dd[[%d]], %s, %s)", nm, as.integer(s$col), rx_map(s$cats), rx_s(if (is.null(s$delim)) ";" else s$delim))))
  out <- c(lab, sprintf("  %s <- cat_var(dd[[%d]], %s)", nm, as.integer(s$col), rx_map(s$cats)))
  if (score) out <- c(out, if (nzchar(rx_pts(s))) sprintf(tr_("  %s <- score(%s%s)                       # 段階の得点（アプリで選んだ配点）"), nm, nm, rx_pts(s))
                         else sprintf(tr_("  %s <- score(%s)                       # 先頭の選択肢を高い点にした段階の得点"), nm, nm))
  out
}
# 複数の項目（同じ選択肢）の得点の行列
rx_items <- function(nm, s, numcols) {
  cols <- unlist(s$cols); rev <- unlist(s$reverse)
  c(sprintf("  # %s", rx_cmt(paste(unlist(s$labels), collapse = " / "))),
    sprintf("  %s <- sapply(%s, function(j) score(cat_var(dd[[j]], %s)%s))", nm, paste0("c(", paste(cols, collapse = ", "), ")"), rx_map(s$cats), rx_pts(s)),
    sprintf("  colnames(%s) <- %s", nm, rx_vec(unlist(s$labels))),
    if (length(rev)) sprintf(tr_("  for (j in which(%s %%in%% %s)) %s[, j] <- %s - %s[, j]   # 逆転項目"), paste0("c(", paste(cols, collapse = ", "), ")"), paste0("c(", paste(rev, collapse = ", "), ")"), nm, { pp <- lev_points(s, unique(slot_labels(s)), 1); fmt_pts(min(pp) + max(pp)) }, nm) else NULL)
}
rx_filter <- function(f) {
  if (is.null(f) || is.null(f$col) || !length(f$values)) return("  dd <- d")
  vals <- unlist(f$values)
  if (identical(f$type, "multi")) return(c(sprintf(tr_("  # 絞り込み：%s が %s のいずれかを含む人"), rx_cmt(f$label), rx_cmt(paste(vals, collapse = tr_("・")))),
                                         sprintf("  dd <- d[vapply(strsplit(d[[%d]], %s, fixed = TRUE), function(t) any(trimws(t) %%in%% %s), TRUE) & !is.na(d[[%d]]), , drop = FALSE]", as.integer(f$col), rx_s(if (is.null(f$delim)) ";" else f$delim), rx_vec(vals), as.integer(f$col))))
  c(sprintf(tr_("  # 絞り込み：%s が %s の人"), rx_cmt(f$label), rx_cmt(paste(vals, collapse = tr_("・")))), sprintf("  dd <- d[!is.na(d[[%d]]) & d[[%d]] %%in%% %s, , drop = FALSE]", as.integer(f$col), as.integer(f$col), rx_vec(vals)))
}
# 尺度得点（アプリで作った列）を、項目から計算するコード
rx_computed <- function(defs, numcols) {
  out <- character(0)
  for (d in defs) {
    if (identical(d$kind, "cut")) {
      z <- d$srcSlot; col <- as.integer(d$col)
      x <- if (identical(z$type, "numeric")) { if (is.null(numcols[[as.character(z$col)]]) && !any(vapply(defs, function(e) identical(as.integer(e$col), as.integer(z$col)), TRUE))) numcols[[as.character(z$col)]] <- z; sprintf(tr_("as.numeric(d[[\"%d_数値\"]])"), as.integer(z$col)) } else sprintf("score(cat_var(d[[%d]], %s)%s)", as.integer(z$col), rx_map(z$cats), rx_pts(z))
      out <- c(out, "", sprintf(tr_("# 「%s」：「%s」の値を分けて作った列（区切りの値以上が上の群。区切り：%s）"), rx_cmt(d$name), rx_cmt(z$label), switch(d$how %||% "", median = tr_("中央値"), mean = tr_("平均"), tr_("指定した値"))),
               sprintf("d[[%d]] <- %s[findInterval(%s, %s) + 1]", col, rx_vec(unlist(d$names)), x, rx_num(CUTS[[as.character(col)]])))
      next
    }
    if (identical(d$kind, "period")) {
      out <- c(out, "", sprintf(tr_("# 「%s」：「%s」の日時を区切って作った回の列"), rx_cmt(d$name), rx_cmt(d$srcLabel %||% "")),
               sprintf("d[[%d]] <- %s[findInterval(to_min(d[[%d]]), to_min(gsub(\"-\", \"/\", sub(\"T\", \" \", %s)))) + 1]", as.integer(d$col), rx_vec(unlist(d$names)), as.integer(d$src), rx_vec(unlist(d$breaks))))
      next
    }
    rev <- unlist(d$reverse)
    out <- c(out, "", sprintf(tr_("# 尺度得点「%s」：%d 項目の%s点（すべての項目に答えた人だけ）"), rx_cmt(d$name), length(d$items), tolower(if (identical(d$method, "sum")) tr_("合計") else tr_("平均"))),
             sprintf("sc <- cbind(%s)", paste(vapply(d$items, function(s) {
               v <- if (identical(s$type, "numeric")) { numcols[[as.character(s$col)]] <- s; sprintf(tr_("as.numeric(d[[\"%d_数値\"]])"), as.integer(s$col)) } else sprintf("score(cat_var(d[[%d]], %s)%s)", as.integer(s$col), rx_map(s$cats), rx_pts(s))
               if (s$col %in% rev && !identical(s$type, "numeric")) { pp <- lev_points(s, unique(slot_labels(s))); sprintf("%s - %s", fmt_pts(min(pp) + max(pp)), v) } else v
             }, ""), collapse = ",\n            ")),
             sprintf(tr_("d[[\"%d_数値\"]] <- ifelse(complete.cases(sc), %s(sc), NA)"), as.integer(d$col), if (identical(d$method, "sum")) "rowSums" else "rowMeans"))
  }
  out
}
rx_appvals <- function(res) {
  if (!isTRUE(res$ok)) return(paste0("  cat(", rx_s(paste0(tr_(">> アプリ：計算できませんでした（"), rx_cmt(res$message), tr_("）\n"))), ")"))
  hl <- vapply(res$headline %||% list(), function(h) paste0(h$k, " = ", h$v), "")
  paste0("  cat(", rx_s(paste0(tr_(">> アプリの値："), rx_cmt(paste(hl, collapse = tr_("、"))), "\n")), tr_(")   # 上の結果と見比べる"))
}
`%||%` <- function(a, b) if (is.null(a)) b else a

# コードの中の日本語（{{…}}）を、表示の言語に置き換える。{{…}} は tools/i18n.py が辞書の見出しとして拾う
rx_t <- function(code) {
  vapply(code, function(z) {
    m <- unique(regmatches(z, gregexpr("\\{\\{[^{}]+\\}\\}", z))[[1]])
    for (k in m) z <- gsub(k, tr_(substr(k, 3, nchar(k) - 2)), z, fixed = TRUE)
    z
  }, "", USE.NAMES = FALSE)
}
# スクリプトの冒頭に置く関数。使う解析があるときだけ書き出す（名前が本文に出てくるものを、依存する順に選ぶ）
RX_FUN <- list(
  crosstab = c("# {{人数の表（回答のない選択肢は除く）と、行・列の割合 (%)}}",
    'crosstab <- function(a, b) {',
    '  tab <- table(a, b); tab <- tab[rowSums(tab) > 0, colSums(tab) > 0, drop = FALSE]',
    '  cat("{{人数}}\\n"); print(tab); cat("{{行の割合 (%)}}\\n"); print(round(100 * prop.table(tab, 1), 1)); cat("{{列の割合 (%)}}\\n"); print(round(100 * prop.table(tab, 2), 1))',
    '  invisible(tab)',
    '}'),
  cramer_v = c("# {{クラメールの V（2×2 の表では φ）}}",
    'cramer_v <- function(tab) sqrt(unname(suppressWarnings(chisq.test(tab, correct = FALSE))$statistic) / (sum(tab) * (min(dim(tab)) - 1)))'),
  fisher_p = c("# {{フィッシャーの正確確率検定。表が大きくて計算できないときはモンテカルロ法（20 万回、乱数の種は固定）}}",
    'fisher_any <- function(tab) tryCatch(fisher.test(tab, workspace = 2e6), error = function(e) { set.seed(20240101); fisher.test(tab, simulate.p.value = TRUE, B = 200000) })'),
  count_test = c("# {{人数の比較：期待度数が 5 未満のセルがあればフィッシャー、なければカイ二乗。p を返す}}",
    'count_test <- function(tab) {',
    '  tab <- tab[rowSums(tab) > 0, colSums(tab) > 0, drop = FALSE]; if (any(dim(tab) < 2)) return(NA)',
    '  if (any(outer(rowSums(tab), colSums(tab)) / sum(tab) < 5)) fisher_any(tab)$p.value else chisq.test(tab, correct = FALSE)$p.value',
    '}'),
  summary_by = c("# {{群ごとの要約（全体の行を最後に足す）}}",
    'summary_by <- function(y, g = NULL) {',
    '  f <- function(v) c(n = length(v), `{{平均}}` = mean(v), `{{標準偏差}}` = sd(v), `{{最小}}` = min(v), `{{第1四分位}}` = quantile(v, 0.25, names = FALSE), `{{中央値}}` = median(v), `{{第3四分位}}` = quantile(v, 0.75, names = FALSE), `{{最大}}` = max(v))',
    '  do.call(rbind, lapply(c(if (!is.null(g)) split(y, g), list(`{{全体}}` = y)), f))',
    '}'),
  rank_by = c("# {{群ごとの人数・平均順位・中央値}}",
    'rank_by <- function(y, g) cbind(n = table(g), `{{平均順位}}` = tapply(rank(y), g, mean), `{{中央値}}` = tapply(y, g, median))'),
  u_test = c("# {{U 検定の U、|Z|（同順位と連続性の補正あり）、p、効果量 r = |Z| / √N}}",
    'u_test <- function(y, g) {',
    '  x1 <- y[g == levels(g)[1]]; x2 <- y[g == levels(g)[2]]; n1 <- length(x1); n2 <- length(x2); N <- n1 + n2',
    '  W <- sum(rank(c(x1, x2))[1:n1]) - n1 * (n1 + 1) / 2; t <- table(c(x1, x2)); d <- W - n1 * n2 / 2',
    '  z <- (d - sign(d) * 0.5) / sqrt(n1 * n2 / 12 * ((N + 1) - sum(t^3 - t) / (N * (N - 1))))',
    '  c(U = min(W, n1 * n2 - W), `|Z|` = abs(z), p = 2 * pnorm(-abs(z)), r = abs(z) / sqrt(N))',
    '}'),
  v_test = c("# {{符号付順位検定の V、|Z|、p、効果量 r = |Z| / √（差が 0 でない人数）}}",
    'v_test <- function(x, y) {',
    '  d <- x - y; d <- d[d != 0]; n <- length(d); r <- rank(abs(d)); V <- sum(r[d > 0]); t <- table(r); e <- V - n * (n + 1) / 4',
    '  z <- (e - sign(e) * 0.5) / sqrt(n * (n + 1) * (2 * n + 1) / 24 - sum(t^3 - t) / 48)',
    '  c(V = V, `|Z|` = abs(z), p = 2 * pnorm(-abs(z)), r = abs(z) / sqrt(n))',
    '}'),
  hedges_g = c("# {{効果量 Hedges の g（平均の差 ÷ 併合標準偏差に、小標本の補正をかけた値）}}",
    'hedges_g <- function(y, g) {',
    '  m <- tapply(y, g, mean); v <- tapply(y, g, var); n <- tapply(y, g, length)',
    '  unname((m[1] - m[2]) / sqrt(sum((n - 1) * v) / (sum(n) - 2)) * (1 - 3 / (4 * sum(n) - 9)))',
    '}'),
  eta_sq = c("# {{効果量 η²（群間の平方和 ÷ 全体の平方和）}}",
    'eta_sq <- function(y, g) sum((ave(y, g) - mean(y))^2) / sum((y - mean(y))^2)'),
  games_howell = c("# {{ゲームス・ハウエルの方法による多重比較（分散が等しいと仮定しない）}}",
    'games_howell <- function(y, g) {',
    '  m <- tapply(y, g, mean); se2 <- tapply(y, g, var) / tapply(y, g, length); n <- tapply(y, g, length); k <- nlevels(g)',
    '  t(combn(k, 2, function(z) { i <- z[1]; j <- z[2]',
    '    t <- (m[[i]] - m[[j]]) / sqrt(se2[[i]] + se2[[j]]); df <- (se2[[i]] + se2[[j]])^2 / (se2[[i]]^2 / (n[[i]] - 1) + se2[[j]]^2 / (n[[j]] - 1))',
    '    c(`{{平均の差}}` = m[[i]] - m[[j]], t = abs(t), df = df, `{{調整後の p}}` = ptukey(abs(t) * sqrt(2), k, df, lower.tail = FALSE)) })) -> out',
    '  rownames(out) <- combn(levels(g), 2, paste, collapse = " - "); out',
    '}'),
  group_test = c("# {{群の比較を 1 行にまとめる。kind：mean（ウェルチの検定）か rank（順位の検定）。検定できないときは NA}}",
    'group_test <- function(y, g, kind) {',
    '  ok <- !is.na(y) & !is.na(g); y <- y[ok]; g <- droplevels(g[ok]); two <- nlevels(g) == 2; none <- c(`{{統計量}}` = NA, df1 = NA, df2 = NA, p = NA, `{{効果量}}` = NA)',
    '  if (nlevels(g) < 2 || length(unique(y)) < 2 || (kind == "mean" && (any(table(g) < 2) || any(tapply(y, g, var) == 0)))) return(none)',
    '  none[] <- if (kind == "mean" && two) { r <- t.test(y ~ g); c(r$statistic, r$parameter, NA, r$p.value, hedges_g(y, g)) }',
    '    else if (kind == "mean") { r <- oneway.test(y ~ g); c(r$statistic, r$parameter, r$p.value, eta_sq(y, g)) }',
    '    else if (two) { r <- u_test(y, g); c(r["U"], NA, NA, r["p"], r["r"]) }',
    '    else { r <- kruskal.test(y, g); c(r$statistic, r$parameter, NA, r$p.value, r$statistic / (length(y) - 1)) }',
    '  none',
    '}'),
  breslow_day = c("# {{ブレスロー・デイ検定（タロンの補正つき）：層ごとのオッズ比が等しいか。or は共通オッズ比}}",
    'breslow_day <- function(t3, or) {',
    '  d <- v <- numeric(dim(t3)[3])',
    '  for (k in seq_along(d)) {',
    '    a <- t3[1, 1, k]; m1 <- sum(t3[1, , k]); n1 <- sum(t3[, 1, k]); N <- sum(t3[, , k])',
    '    # {{共通オッズ比のもとで期待される人数 E を、2 次方程式から求める}}',
    '    A <- 1 - or; B <- N - m1 - n1 + or * (m1 + n1); C <- -or * m1 * n1',
    '    r <- if (abs(A) < 1e-12) -C / B else (-B + c(-1, 1) * sqrt(B^2 - 4 * A * C)) / (2 * A)',
    '    E <- r[r >= max(0, m1 + n1 - N) - 1e-9 & r <= min(m1, n1) + 1e-9][1]',
    '    d[k] <- a - E; v[k] <- 1 / (1 / E + 1 / (m1 - E) + 1 / (n1 - E) + 1 / (N - m1 - n1 + E))',
    '  }',
    '  x <- sum(d^2 / v) - sum(d)^2 / sum(v); df <- length(d) - 1; c(`χ²` = x, df = df, p = pchisq(x, df, lower.tail = FALSE))',
    '}'),
  hist_breaks = c("# {{ヒストグラムの区切り。how：auto・sturges・fd・int}}",
    'hist_breaks <- function(y, how) {',
    '  r <- range(y); if (r[1] == r[2]) return(r + c(-0.5, 0.5))',
    '  if (how == "int" || (how == "auto" && all(abs(y - round(y)) < 1e-9) && diff(r) <= 30)) return(seq(floor(r[1]) - 0.5, ceiling(r[2]) + 0.5, by = 1))',
    '  b <- pretty(r, n = max(1, if (how == "fd") nclass.FD(y) else nclass.Sturges(y))); if (max(b) <= r[2]) c(b, max(b) + diff(b[1:2])) else b',
    '}'),
  vif = c("# {{分散拡大係数 VIF。X は説明変数の行列}}",
    'vif <- function(X) if (ncol(X) < 2) NA else sapply(seq_len(ncol(X)), function(j) 1 / (1 - summary(lm(X[, j] ~ X[, -j]))$r.squared))'),
  to_min = c("# {{日時の文字を、1970-01-01 0:00 からの分に直す（年/月/日、月/日/年、日/月/年。午前・午後にも対応）}}",
    'to_min <- function(x) {',
    '  part <- function(re, n) { m <- regmatches(x, regexec(re, x)); matrix(vapply(m, function(z) if (length(z)) as.numeric(z[2:(n + 1)]) else rep(NA_real_, n), numeric(n)), ncol = n, byrow = TRUE) }',
    '  x <- trimws(x); x[is.na(x)] <- ""; v <- part("^([0-9]+)[/.-]([0-9]+)[/.-]([0-9]+)", 3); h <- part("([0-9]{1,2}):([0-9]{2})", 2)',
    '  e <- !is.na(v[, 1]) & v[, 1] < 100; if (any(e)) v[e, ] <- v[e, if (any(v[e, 1] > 12)) c(3, 2, 1) else c(3, 1, 2)]   # {{年が最後に来る形を 年・月・日 に並べ替える}}',
    '  h[is.na(h)] <- 0; pm <- grepl("\u5348\u5f8c|PM|p\\\\.m\\\\.", x, ignore.case = TRUE); am <- grepl("\u5348\u524d|AM|a\\\\.m\\\\.", x, ignore.case = TRUE)',
    '  h[pm & h[, 1] < 12, 1] <- h[pm & h[, 1] < 12, 1] + 12; h[am & h[, 1] == 12, 1] <- 0',
    '  as.numeric(as.Date(paste(v[, 1], v[, 2], v[, 3], sep = "-"), format = "%Y-%m-%d")) * 1440 + h[, 1] * 60 + h[, 2]',
    '}'),
  cfa_ml = c("# {{確認的因子分析（最尤法）。X は項目の得点、f は項目ごとの因子の番号。因子の分散を 1 に固定する}}",
    'cfa_ml <- function(X, f) {',
    '  n <- nrow(X); p <- ncol(X); m <- max(f); S <- cov(X) * (n - 1) / n; lw <- which(lower.tri(diag(m)), arr.ind = TRUE); q <- nrow(lw); ld <- as.numeric(determinant(S)$modulus)',
    '  model <- function(b) { L <- matrix(0, p, m); L[cbind(1:p, f)] <- b[1:p]; Phi <- diag(m); if (q) Phi[lw] <- Phi[lw[, 2:1, drop = FALSE]] <- tanh(b[2 * p + 1:q]); th <- exp(b[p + 1:p]); list(L = L, Phi = Phi, th = th, Sigma = L %*% Phi %*% t(L) + diag(th)) }',
    '  loss <- function(b) { M <- model(b); R <- tryCatch(chol(M$Sigma), error = function(e) NULL); if (is.null(R)) return(1e10); 2 * sum(log(diag(R))) + sum(S * chol2inv(R)) - ld - p }',
    '  grad <- function(b) { M <- model(b); R <- tryCatch(chol(M$Sigma), error = function(e) NULL); if (is.null(R)) return(0 * b); Si <- chol2inv(R); G <- Si - Si %*% S %*% Si',
    '    c((2 * G %*% M$L %*% M$Phi)[cbind(1:p, f)], diag(G) * M$th, if (q) 2 * (t(M$L) %*% G %*% M$L)[lw] * (1 - M$Phi[lw]^2)) }',
    '  o <- optim(c(sqrt(diag(S)) * 0.7, log(diag(S) * 0.5), rep(atanh(0.3), q)), loss, grad, method = "BFGS", control = list(maxit = 2000, reltol = 1e-12)); M <- model(o$par)',
    '  se <- sqrt(diag(solve(optimHess(o$par, loss, grad)) * 2 / n))[1:p]; load <- M$L[cbind(1:p, f)]; std <- load / sqrt(diag(M$Sigma))',
    '  x <- n * o$value; df <- p * (p + 1) / 2 - 2 * p - q; x0 <- n * (sum(log(diag(S))) - ld); df0 <- p * (p - 1) / 2',
    '  cat("{{因子負荷量}}\\n"); print(data.frame(`{{因子}}` = f, `{{標準化負荷量}}` = std, `{{負荷量}}` = load, `{{標準誤差}}` = se, z = load / se, p = 2 * pnorm(-abs(load / se)), row.names = make.unique(colnames(X)), check.names = FALSE))',
    '  cat("{{因子ごとの信頼性}}\\n"); print(t(sapply(1:m, function(k) { j <- f == k; c(`{{項目数}}` = sum(j), `ω` = sum(load[j])^2 / (sum(load[j])^2 + sum(M$th[j])), AVE = mean(std[j]^2)) })))',
    '  if (q) { cat("{{因子間の相関}}\\n"); print(M$Phi) }',
    '  D <- (S - M$Sigma) / sqrt(outer(diag(S), diag(S))); srmr <- sqrt(mean(D[upper.tri(D, diag = TRUE)]^2))',
    '  if (df == 0) { cat("{{自由度が 0 のため、当てはまりは評価できない。}}\\n"); return(invisible()) }',
    '  ncp <- function(pr) if (pchisq(x, df) < pr) 0 else uniroot(function(l) pchisq(x, df, ncp = l) - pr, c(0, max(3 * x, 10)))$root   # {{RMSEA の 90% 信頼区間に使う非心度}}',
    '  cat("{{当てはまりの指標}}\\n"); print(c(`χ²` = x, df = df, p = pchisq(x, df, lower.tail = FALSE), CFI = 1 - max(x - df, 0) / max(x0 - df0, x - df, 0), TLI = (x0 / df0 - x / df) / (x0 / df0 - 1),',
    '    RMSEA = sqrt(max((x - df) / (n * df), 0)), `{{90% 下限}}` = sqrt(ncp(0.95) / (n * df)), `{{90% 上限}}` = sqrt(ncp(0.05) / (n * df)), SRMR = srmr))',
    '}'))
RX_NAME <- function(k) if (k == "fisher_p") "fisher_any" else k
rx_funs <- function(body) {
  use <- character(0); src <- body
  repeat {
    add <- Filter(function(k) !(k %in% use) && any(grepl(paste0("\\b", RX_NAME(k), "\\("), src)), names(RX_FUN))
    if (!length(add)) break
    use <- c(use, add); src <- unlist(RX_FUN[add])
  }
  unlist(lapply(Filter(function(k) k %in% use, names(RX_FUN)), function(k) c("", rx_t(RX_FUN[[k]]))))
}
rx_num <- function(x) paste0("c(", paste(vapply(x, function(v) format(v, digits = 15), ""), collapse = ", "), ")")

# 解析ごとの計算のコード。アプリの表に出る数値をすべて、R の標準の関数（と上の関数）で計算し直す
rx_analysis <- function(req, res, numcols, wordcol = "") {
  s <- req$slots; o <- req$opts; t <- req$type; L <- character(0); add <- function(...) L <<- c(L, rx_t(c(...)))
  v <- function(nm, sl, score = FALSE) L <<- c(L, rx_var(nm, sl, score, numcols))
  items <- function(nm, sl) L <<- c(L, rx_items(nm, sl, numcols))
  gy <- function() { v("g", s$g); v("y", s$y, TRUE); add("  ok <- !is.na(g) & !is.na(y); g <- droplevels(g[ok]); y <- y[ok]") }
  xy <- function() { v("x", s$x, TRUE); v("y", s$y, TRUE); add("  ok <- !is.na(x) & !is.na(y); x <- x[ok]; y <- y[ok]") }
  on <- function(k, d = FALSE) isTRUE(o[[k]] %||% d); alpha <- as.numeric(o$alpha %||% 0.05)
  resid <- '  E <- outer(rowSums(tab), colSums(tab)) / sum(tab); cat("{{期待度数}}\\n"); print(round(E, 2)); cat("{{調整済み残差}}\\n"); print(round(chisq.test(tab, correct = FALSE)$stdres, 2))'
  switch(t,
    freq = { v("a", s$a)
      if (identical(s$a$type, "multi")) add("  a <- a[!is.na(a[, 1]), , drop = FALSE]; cat(\"n =\", nrow(a), \"\\n\"); print(cbind(`{{回答数}}` = colSums(a), `{{割合 (%)}}` = 100 * colMeans(a)))")
      else { add("  tab <- table(a); print(cbind(`{{度数}}` = tab, `{{割合 (%)}}` = 100 * prop.table(tab)))")
        if (on("gof")) add("  print(chisq.test(tab))                         # {{適合度検定（すべての選択肢が同じ割合か）}}") } },
    freqmulti = { it <- s$items; cols <- paste0("c(", paste(unlist(it$cols), collapse = ", "), ")"); lev <- unique(slot_labels(it)); rk <- rank_levels(lev, length(unlist(it$cols)))
      if (!is.null(s$g)) v("g", s$g)
      add(sprintf("  F <- lapply(%s, function(j) cat_var(dd[[j]], ", cols)); L[length(L)] <- paste0(L[length(L)], rx_map(it$cats), "))"); L <- c(L, sprintf("  names(F) <- %s", rx_vec(unlist(it$labels))))
      if (on("excltie") && !is.null(rk)) add("  # {{同じ順位を複数の項目に付けた回答を除く}}", "  tie <- apply(sapply(F, as.integer), 1, function(r) any(duplicated(r[!is.na(r)]))); F <- lapply(F, function(f) f[!tie])", if (!is.null(s$g)) "  g <- g[!tie]")
      if (!is.null(s$g)) add("  g <- droplevels(g); for (k in names(F)) { cat(k, \"\\n\"); tab <- table(g, F[[k]]); print(tab); print(round(100 * prop.table(tab, 1), 1)) }")
      else { add("  tab <- t(sapply(F, table)); print(cbind(tab, n = rowSums(tab))); cat(\"{{割合 (%)}}\\n\"); print(round(100 * prop.table(tab, 1), 1))")
        if (on("friedman")) { L <- c(L, sprintf("  X <- sapply(F, function(f) score(f%s)); m <- X[complete.cases(X), , drop = FALSE]", rx_pts(it)))
          add("  ft <- friedman.test(m); print(ft); cat(\"{{Kendall の W =}}\", ft$statistic / (nrow(m) * (ncol(m) - 1)), \"\\n\")", "  cat(\"{{平均順位}}\\n\"); print(colMeans(t(apply(m, 1, rank))))") } } },
    chisq = { v("a", s$a); v("b", s$b); add("  tab <- crosstab(a, b)", sprintf("  print(chisq.test(tab, correct = %s))", if (on("yates")) "TRUE" else "FALSE"), "  cat(\"{{Cramér の V（2×2 の表では φ）=}}\", cramer_v(tab), \"\\n\")", resid,
      if (identical(o$residMode, "bonf")) sprintf("  cat(\"{{有意とみなす残差の絶対値 =}}\", qnorm(1 - %s / (2 * length(tab))), \"\\n\")", format(alpha)) else sprintf("  cat(\"{{有意とみなす残差の絶対値 =}}\", qnorm(1 - %s / 2), \"\\n\")", format(alpha))) },
    fisher = { v("a", s$a); v("b", s$b); add("  tab <- crosstab(a, b); print(fisher_any(tab))", "  cat(\"{{Cramér の V（2×2 の表では φ）=}}\", cramer_v(tab), \"\\n\")", resid) },
    mwu = { gy(); add("  print(wilcox.test(y ~ g, exact = FALSE, correct = TRUE))   # {{正規近似（同順位と連続性の補正あり）}}", "  print(u_test(y, g)); print(rank_by(y, g))",
      if (identical(s$y$type, "numeric")) "  print(summary_by(y, g))" else "  crosstab(g, y)") },
    kw = { gy(); add("  kt <- kruskal.test(y, g); print(kt); cat(\"{{効果量 ε² =}}\", kt$statistic / (length(y) - 1), \"\\n\"); print(rank_by(y, g))",
      if (identical(s$y$type, "numeric")) "  print(summary_by(y, g))" else "  crosstab(g, y)",
      "  if (nlevels(g) > 2) print(pairwise.wilcox.test(y, g, p.adjust.method = \"holm\", exact = FALSE)$p.value)   # {{多重比較}}") },
    spearman = { xy(); add("  print(cor.test(x, y, method = \"spearman\", exact = FALSE)); cat(\"n =\", length(x), \"\\n\")", if (!is.null(res$xtab)) "  crosstab(x, y)                                # {{得点（または値）の組み合わせごとの人数}}") },
    multi = { v("M", s$m); v("g", s$g); add("  ok <- !is.na(M[, 1]) & !is.na(g); M <- M[ok, , drop = FALSE]; g <- droplevels(g[ok]); n <- table(g); print(n)",
      "  cnt <- t(apply(M, 2, function(x) tapply(x, g, sum))); cat(\"{{人数}}\\n\"); print(cnt); cat(\"{{割合 (%)}}\\n\"); print(100 * sweep(cnt, 2, n, \"/\"))",
      "  p <- apply(cnt, 1, function(k) if (sum(k) %in% c(0, sum(n))) NA else count_test(rbind(k, n - k)))   # {{選択肢ごと（期待度数 5 未満があればフィッシャー）}}",
      "  print(cbind(p = p, `{{補正後の p}}` = p.adjust(p, \"holm\")))") },
    wsr = { xy(); add("  print(wilcox.test(x, y, paired = TRUE, exact = FALSE, correct = TRUE)); print(v_test(x, y))",
      "  d <- sign(x - y); print(rbind(`{{人数}}` = c(`1 > 2` = sum(d > 0), `1 < 2` = sum(d < 0), `1 = 2` = sum(d == 0)), `{{割合 (%)}}` = 100 * c(mean(d > 0), mean(d < 0), mean(d == 0))))", "  crosstab(x, y)") },
    mcnemar = { v("a", s$x); v("b", s$y); add("  ok <- !is.na(a) & !is.na(b); tab <- table(a[ok], b[ok]); print(tab)",
      "  cat(\"{{先頭の選択肢を選んだ割合 (%)}}\", 100 * rowSums(tab)[1] / sum(tab), 100 * colSums(tab)[1] / sum(tab), \"\\n\")",
      "  if (tab[1, 2] + tab[2, 1] < 25) print(binom.test(tab[1, 2], tab[1, 2] + tab[2, 1], 0.5)) else print(mcnemar.test(tab, correct = TRUE))   # {{不一致が 25 未満なら正確二項検定}}") },
    trend = { v("b", s$b); v("o", s$o); add("  tab <- crosstab(o, b)", if (is.null(s$o[["points"]])) "  print(prop.trend.test(tab[, 1], rowSums(tab)))"
      else sprintf("  print(prop.trend.test(tab[, 1], rowSums(tab), score = %s))   # {{段階の得点は、アプリで選んだ配点}}", rx_num(lev_points(s$o, unlist(res$xtab$rows))))) },
    strat = { v("a", s$a); v("b", s$b); v("z", s$z); add("  ok <- !is.na(a) & !is.na(b) & !is.na(z); a <- droplevels(a[ok]); b <- droplevels(b[ok]); z <- droplevels(z[ok]); t3 <- table(a, b, z); print(t3)",
      "  # {{層ごとのカイ二乗検定（最後の行は層を分けない全体）}}",
      "  one <- function(tab) { n <- sum(tab); tab <- tab[rowSums(tab) > 0, colSums(tab) > 0, drop = FALSE]; if (any(dim(tab) < 2)) return(c(n, rep(NA, 5)))",
      "    ct <- suppressWarnings(chisq.test(tab, correct = FALSE)); c(n, ct$statistic, ct$parameter, ct$p.value, cramer_v(tab), 100 * mean(ct$expected < 5)) }",
      "  out <- rbind(t(sapply(levels(z), function(k) one(t3[, , k]))), `{{全体}}` = one(table(a, b))); colnames(out) <- c(\"n\", \"χ²\", \"df\", \"p\", \"V\", \"{{期待度数 5 未満 (%)}}\"); print(out)",
      "  t3 <- t3[, , apply(t3, 3, sum) > 1, drop = FALSE]; mh <- mantelhaen.test(t3, correct = FALSE); print(mh)",
      if (length(res$grids) > 1) c("  cat(\"{{層ごとのオッズ比（各セルに 0.5 を足した値）}}\\n\"); print(apply(t3 + 0.5, 3, function(k) k[1, 1] * k[2, 2] / (k[1, 2] * k[2, 1])))",
        "  cat(\"{{ブレスロー・デイ検定}}\\n\"); print(breslow_day(t3, unname(mh$estimate)))")) },
    numsum = { v("y", s$y, TRUE); if (!is.null(s$g)) { v("g", s$g); add("  ok <- !is.na(y) & !is.na(g); y <- y[ok]; g <- droplevels(g[ok]); print(summary_by(y, g))") } else add("  y <- y[!is.na(y)]; print(summary_by(y))")
      add("  cat(\"{{歪度 =}}\", mean((y - mean(y))^3) / sd(y)^3, \"\\n\")", sprintf("  bin <- cut(y, hist_breaks(y, \"%s\"), right = FALSE, include.lowest = TRUE, dig.lab = 6)   # {{ヒストグラムの階級}}", o$bins %||% "auto"),
          if (!is.null(s$g)) "  print(table(bin, g))" else "  tab <- table(bin); print(cbind(`{{度数}}` = tab, `{{割合 (%)}}` = 100 * prop.table(tab)))") },
    ttest = { gy(); add("  print(summary_by(y, g))", sprintf("  tt <- t.test(y ~ g, var.equal = %s); print(tt)   # %s", if (on("student")) "TRUE" else "FALSE", if (on("student")) "{{スチューデントの t 検定}}" else "{{ウェルチの t 検定}}"),
      "  cat(\"{{平均の差 =}}\", tt$estimate[1] - tt$estimate[2], \" {{Hedges の g =}}\", hedges_g(y, g), \"\\n\")") },
    anova = { gy(); add("  print(summary_by(y, g))", sprintf("  print(oneway.test(y ~ g, var.equal = %s)); cat(\"η² =\", eta_sq(y, g), \"\\n\")   # %s", if (on("classic")) "TRUE" else "FALSE", if (on("classic")) "{{一元配置分散分析}}" else "{{ウェルチの分散分析}}"),
      if (on("classic")) "  print(TukeyHSD(aov(y ~ g)))                    # {{テューキーの多重比較（差の向きはアプリと逆）}}" else "  print(games_howell(y, g))                      # {{多重比較}}") },
    pairedt = { xy(); add("  print(rbind(x = summary_by(x)[1, ], y = summary_by(y)[1, ], `x - y` = summary_by(x - y)[1, ]))", "  print(t.test(x, y, paired = TRUE)); cat(\"dz =\", mean(x - y) / sd(x - y), \"\\n\")") },
    pearson = { xy(); add("  print(cor.test(x, y, method = \"pearson\")); cat(\"n =\", length(x), \"\\n\"); print(coef(lm(y ~ x)))   # {{回帰直線の切片と傾き}}") },
    alpha = { items("X", s$items); add("  X <- X[complete.cases(X), , drop = FALSE]; k <- ncol(X); total <- rowSums(X); R <- cor(X); r <- mean(R[upper.tri(R)])",
      "  alpha <- function(X) ncol(X) / (ncol(X) - 1) * (1 - sum(apply(X, 2, var)) / var(rowSums(X)))   # {{クロンバックの α}}",
      "  print(cbind(`{{平均}}` = colMeans(X), `{{標準偏差}}` = apply(X, 2, sd), `{{修正済み項目−合計相関}}` = sapply(1:k, function(j) cor(X[, j], total - X[, j])), `{{除いたときの α}}` = if (k > 2) sapply(1:k, function(j) alpha(X[, -j])) else NA))",
      "  omega <- NA; if (k > 2) { f <- factanal(covmat = R, factors = 1, n.obs = nrow(X)); l <- abs(sum(f$loadings))^2; omega <- l / (l + sum(f$uniquenesses)) }   # {{1 因子の負荷量から求める ω}}",
      "  print(c(`{{項目数}}` = k, n = nrow(X), `α` = alpha(X), `{{標準化 α}}` = k * r / (1 + (k - 1) * r), `ω` = omega, `{{項目間相関の平均}}` = r, `{{合計点の平均}}` = mean(total), `{{合計点の標準偏差}}` = sd(total)))") },
    factor = { items("X", s$items); nf0 <- o$nf %||% "auto"; rot <- o$rotation %||% "promax"
      add("  X <- X[complete.cases(X), , drop = FALSE]; p <- ncol(X); n <- nrow(X); R <- cor(X); ev <- eigen(R, only.values = TRUE)$values",
          "  cat(\"{{相関行列の固有値と累積寄与率 (%)}}\\n\"); print(cbind(ev, 100 * cumsum(ev) / p))",
          "  Ri <- solve(R); Q <- -Ri / sqrt(outer(diag(Ri), diag(Ri))); off <- upper.tri(R); x <- -(n - 1 - (2 * p + 5) / 6) * log(det(R)); df <- p * (p - 1) / 2",
          "  print(c(KMO = sum(R[off]^2) / (sum(R[off]^2) + sum(Q[off]^2)), `{{バートレットの χ²}}` = x, df = df, p = pchisq(x, df, lower.tail = FALSE)))",
          if (identical(nf0, "auto")) c("  nf <- max(1, sum(ev > 1))   # {{固有値が 1 を超える数（カイザー基準）}}", "  nf <- min(nf, max(1, which(sapply(1:p, function(f) ((p - f)^2 - (p + f)) / 2 >= 0))))   # {{項目の数で求められる因子の数まで}}") else sprintf("  nf <- %d", as.integer(nf0)),
          sprintf("  fa <- factanal(covmat = R, factors = nf, n.obs = n, rotation = if (nf > 1) \"%s\" else \"none\"); print(fa, cutoff = 0)", rot),
          "  L <- unclass(fa$loadings)[, 1:nf, drop = FALSE]; L <- sweep(L, 2, ifelse(colSums(L) < 0, -1, 1), \"*\")   # {{負荷量の合計が正になるよう因子の向きをそろえる}}",
          "  k <- apply(abs(L), 1, which.max); i <- order(k, -apply(abs(L), 1, max)); cat(\"{{因子負荷量と共通性}}\\n\"); print(cbind(L, `{{共通性}}` = 1 - fa$uniquenesses)[i, ])",
          if (identical(rot, "promax")) c("  if (nf > 1) {                                  # {{因子間相関：回転前の負荷量 L0 から L0 L0' = L Φ L' を解く}}",
            "    L0 <- unclass(factanal(covmat = R, factors = nf, n.obs = n, rotation = \"none\")$loadings); B <- solve(crossprod(L), t(L)) %*% L0; cat(\"{{因子間相関}}\\n\"); print(cov2cor(B %*% t(B)))", "  }")
          else "  cat(\"{{寄与率 (%)}}\\n\"); print(100 * colSums(L^2) / p)") },
    ca = { v("a", s$a); v("b", s$b); add("  tab <- crosstab(a, b); print(suppressWarnings(chisq.test(tab, correct = FALSE))); P <- tab / sum(tab); r <- rowSums(P); cc <- colSums(P)",
      "  sv <- svd((P - outer(r, cc)) / sqrt(outer(r, cc))); K <- min(dim(tab)) - 1; d <- sv$d[1:K]",
      "  print(cbind(`{{特異値}}` = d, `{{慣性（固有値）}}` = d^2, `{{寄与率 (%)}}` = 100 * d^2 / sum(d^2), `{{累積寄与率 (%)}}` = 100 * cumsum(d^2) / sum(d^2)))",
      "  xy <- rbind(sweep(sv$u[, 1:2] / sqrt(r), 2, d[1:2], \"*\"), sweep(sv$v[, 1:2] / sqrt(cc), 2, d[1:2], \"*\")); rownames(xy) <- c(rownames(tab), colnames(tab))",
      "  cat(\"{{座標（第1・第2次元。軸の向きは R の環境によって逆になることがある）}}\\n\"); print(xy)") },
    cfa = { ids <- Filter(function(id) !is.null(s[[id]]) && length(unlist(s[[id]]$cols)), paste0("f", 1:8))
      for (k in seq_along(ids)) items(paste0("F", k), s[[ids[k]]])
      nn <- vapply(ids, function(id) length(unlist(s[[id]]$cols)), 1L); idx <- split(seq_len(sum(nn)), rep(seq_along(nn), nn))
      add(sprintf("  X <- cbind(%s); f <- rep(%s, %s); X <- X[complete.cases(X), , drop = FALSE]", paste0("F", seq_along(ids), collapse = ", "), paste0("1:", length(ids)), paste0("c(", paste(nn, collapse = ", "), ")")), "  cfa_ml(X, f)",
          "  if (requireNamespace(\"lavaan\", quietly = TRUE)) {          # {{パッケージ lavaan があれば、それでも計算する（なくてもよい）}}",
          sprintf("    colnames(X) <- paste0(\"x\", seq_len(ncol(X))); fit <- lavaan::cfa(%s, data = as.data.frame(X), std.lv = TRUE, estimator = \"ML\")", rx_s(paste(vapply(seq_along(idx), function(k) paste0("F", k, " =~ ", paste0("x", idx[[k]], collapse = " + ")), ""), collapse = "\n"))),
          "    print(lavaan::fitMeasures(fit, c(\"chisq\", \"df\", \"pvalue\", \"cfi\", \"tli\", \"rmsea\", \"rmsea.ci.lower\", \"rmsea.ci.upper\", \"srmr\")))",
          "    est <- lavaan::standardizedSolution(fit); print(est[est$op == \"=~\", ])", "  }") },
    timeline = { per <- o$per %||% "day"; L <- c(L, paste0("  # ", rx_cmt(s$t$label))); add(sprintf("  day <- as.Date(floor(to_min(dd[[%d]]) / 1440), origin = \"1970-01-01\"); day <- day[!is.na(day)]", as.integer(s$t$col)),
      if (per == "week") "  day <- day - (as.integer(format(day, \"%u\")) - 1)      # {{その週の月曜日にそろえる}}" else if (per == "month") "  day <- as.Date(format(day, \"%Y-%m-01\"))               # {{その月の 1 日にそろえる}}",
      sprintf("  all <- seq(min(day), max(day), by = \"%s\"); n <- as.vector(table(factor(as.character(day), levels = as.character(all))))", per),
      "  print(data.frame(`{{期間}}` = all, `{{回答数}}` = n, `{{累計}}` = cumsum(n), `{{累計の割合 (%)}}` = 100 * cumsum(n) / sum(n), check.names = FALSE), row.names = FALSE)") },
    textmine = { add(sprintf("  # {{「%s」の列には、アプリが自由記述を分けた語が | で区切って入っている（語に分ける処理だけは、ブラウザの辞書を使うためアプリで行う）}}", "%s")); L[length(L)] <- sprintf(L[length(L)], wordcol)
      L <- c(L, sprintf("  w <- dd[[%s]]", rx_s(wordcol))); if (!is.null(s$g)) v("g", s$g)
      add("  has <- !is.na(w); docs <- strsplit(w[has], \"|\", fixed = TRUE); all <- enc2utf8(unlist(docs)); lev <- sort(unique(all), method = \"radix\")",
        "  tf <- table(factor(all, lev)); df <- table(factor(unlist(lapply(docs, unique)), lev))   # {{出現回数と、出現した回答数}}",
        sprintf("  word <- lev[order(-df, -tf)]; word <- head(word[df[word] >= %d], %d)             # {{最低出現数以上の語を、多い順に}}", max(1L, as.integer(o$minf %||% "2")), as.integer(o$top %||% "60")),
        "  cat(\"{{語を取り出せた回答}}\", length(docs), \" {{語の種類}}\", length(lev), \"\\n\"); print(data.frame(`{{語}}` = word, `{{出現した回答数}}` = as.vector(df[word]), `{{割合 (%)}}` = 100 * as.vector(df[word]) / length(docs), `{{出現回数}}` = as.vector(tf[word]), check.names = FALSE))",
        "  M <- t(sapply(docs, function(d) word %in% d)) * 1; if (length(word) == 1) M <- t(M)",
        "  both <- crossprod(M); n1 <- diag(both); J <- both / (outer(n1, n1, \"+\") - both)      # {{Jaccard 係数 = 両方が出た回答数 ÷ どちらかが出た回答数}}",
        sprintf("  e <- which(upper.tri(J) & both >= 2, arr.ind = TRUE); e <- e[order(-J[e]), , drop = FALSE]; e <- e[seq_len(min(nrow(e), %d)), , drop = FALSE]", as.integer(o$edges %||% "60")),
        "  cat(\"{{共起ネットワークの線（Jaccard 係数の大きい組）}}\\n\"); print(data.frame(`{{語 1}}` = word[e[, 1]], `{{語 2}}` = word[e[, 2]], Jaccard = J[e], `{{両方が出た回答数}}` = both[e], check.names = FALSE))",
        if (!is.null(s$g)) c("  g <- droplevels(g[has]); ok <- !is.na(g); n <- table(g); cnt <- apply(M[ok, , drop = FALSE], 2, function(x) tapply(x, g[ok], sum)); colnames(cnt) <- word",
          "  p <- apply(cnt, 2, function(k) if (sum(k) %in% c(0, sum(n))) NA else suppressWarnings(chisq.test(rbind(k, n - k)))$p.value)",
          "  cat(\"{{群ごとの語の使用割合 (%)}}\\n\"); print(n); print(cbind(100 * t(cnt / as.vector(n)), `{{補正後の p}}` = p.adjust(p, \"holm\")))")) },
    table1 = { xs <- s$items$vars; grp <- !is.null(s$g); tst <- grp && on("test", TRUE)
      if (grp) { v("g", s$g); add("  dd <- dd[!is.na(g), , drop = FALSE]; g <- droplevels(g[!is.na(g)]); print(table(g))") } else add("  g <- factor(rep(\"{{全体}}\", nrow(dd)))")
      if (tst) add("  p <- c()")
      pct <- "  n <- colSums(tab); tab <- cbind(tab, `{{全体}}` = rowSums(tab)); print(tab); print(round(100 * sweep(tab, 2, c(n, sum(n)), \"/\"), 1))"
      for (z in xs) { mt <- identical(z$type, "multi"); v("a", z, FALSE); nm <- rx_s(rx_cmt(z$label)); L <- c(L, sprintf("  cat(%s, \"\\n\")", nm))
        if (identical(z$type, "numeric")) add("  ok <- !is.na(a); print(summary_by(a[ok], g[ok]))") else if (mt)
          add("  ok <- !is.na(a[, 1]); n <- table(g[ok]); tab <- t(apply(a[ok, , drop = FALSE], 2, function(x) tapply(x, g[ok], sum))); if (nlevels(g) == 1) tab <- t(tab)", "  tab <- cbind(tab, `{{全体}}` = rowSums(tab)); print(tab); print(round(100 * sweep(tab, 2, c(n, sum(n)), \"/\"), 1))")
        else add("  tab <- unclass(table(a, g))", pct)
        if (on("missing", TRUE)) add(sprintf("  cat(\"{{無回答・対象外}}\\n\"); print(addmargins(table(g, is.na(a%s))))", if (mt) "[, 1]" else ""))
        if (tst && !mt) L <- c(L, sprintf("  p[%s] <- %s", nm, if (identical(z$type, "numeric")) "group_test(a, g, \"mean\")[[\"p\"]]" else if (identical(z$type, "ordinal")) sprintf("group_test(score(a%s), g, \"rank\")[[\"p\"]]", rx_pts(z)) else "count_test(table(a, g))")) }
      if (tst) add("  print(cbind(p = p, `{{補正後の p}}` = p.adjust(p, \"holm\")))") },
    comptab = { xs <- s$items$vars; v("g", s$g); add("  g <- droplevels(g); out <- NULL")
      for (k in seq_along(xs)) { v("y", xs[[k]], TRUE); mn <- identical(o$how, "mean") || (!identical(o$how, "rank") && identical(xs[[k]]$type, "numeric")); nm <- rx_s(rx_cmt(xs[[k]]$label))
        L <- c(L, sprintf("  ok <- !is.na(y) & !is.na(g); cat(%s, \"\\n\"); print(summary_by(y[ok], g[ok])); out <- rbind(out, %s = group_test(y, g, \"%s\"))", nm, nm, if (mn) "mean" else "rank")) }
      add("  print(cbind(out, `{{補正後の p}}` = p.adjust(out[, \"p\"], \"holm\")))") },
    cormat = { xs <- s$items$vars; nms <- paste0("x", seq_along(xs)); for (k in seq_along(xs)) v(nms[k], xs[[k]], TRUE); m <- o$method %||% "pearson"
      add(sprintf("  X <- cbind(%s)", paste(nms, collapse = ", "))); L <- c(L, sprintf("  # %s", paste0(nms, " = ", rx_cmt(vapply(xs, function(z) z$label, "")), collapse = ", ")))
      add(if (on("listwise")) "  X <- X[complete.cases(X), , drop = FALSE]     # {{すべての変数に答えた人だけ}}",
          "  print(cbind(n = colSums(!is.na(X)), `{{平均}}` = colMeans(X, na.rm = TRUE), `{{標準偏差}}` = apply(X, 2, sd, na.rm = TRUE)))",
          sprintf("  k <- ncol(X); R <- P <- matrix(NA, k, k, dimnames = list(colnames(X), colnames(X))); for (i in 2:k) for (j in 1:(i - 1)) { r <- cor.test(X[, i], X[, j], method = \"%s\", exact = FALSE); R[i, j] <- r$estimate; P[i, j] <- r$p.value }", m),
          if (on("holm")) "  P[lower.tri(P)] <- p.adjust(P[lower.tri(P)], \"holm\")   # {{組み合わせの数でホルム法により補正}}", "  cat(\"{{相関係数}}\\n\"); print(R); cat(\"p\\n\"); print(P); cat(\"n\\n\"); print(crossprod(!is.na(X)))") },
    reg = , logit = { xs <- s$x$vars; nms <- paste0("x", seq_along(xs))
      if (identical(t, "reg")) v("y", s$y, TRUE) else { v("y", s$y); add("  y <- droplevels(y); y <- as.numeric(y == levels(y)[1])           # {{先頭の選択肢になるか（1 / 0）}}") }
      for (k in seq_along(xs)) v(nms[k], xs[[k]], !identical(xs[[k]]$type, "nominal"))
      add(sprintf("  m <- data.frame(y = y, %s)", paste0(nms, " = ", nms, collapse = ", ")), "  m <- droplevels(m[complete.cases(m), ])")
      L <- c(L, sprintf("  names(m) <- c(\"y\", %s)", paste(vapply(xs, function(x) rx_s(x$label), ""), collapse = ", ")))
      add(if (identical(t, "reg")) c("  fit <- lm(y ~ ., data = m); print(summary(fit)); print(coef(summary(fit))); cat(\"n =\", nrow(m), \"\\n\"); ci <- confint(fit); print(ci)",
            "  X <- model.matrix(fit)[, -1, drop = FALSE]; k <- apply(X, 2, sd) / sd(m$y); cat(\"{{標準化係数 β と 95% 信頼区間、VIF}}\\n\"); print(cbind(`β` = coef(fit)[-1] * k, ci[-1, , drop = FALSE] * k, VIF = vif(X)))")
          else c("  fit <- glm(y ~ ., data = m, family = binomial, control = glm.control(epsilon = 1e-12, maxit = 100)); print(summary(fit)); print(coef(summary(fit))); print(exp(cbind(`{{オッズ比}}` = coef(fit), confint.default(fit))))",
            "  n <- nrow(m); x <- fit$null.deviance - fit$deviance; df <- fit$df.null - fit$df.residual; cs <- 1 - exp(-x / n)",
            "  print(c(`{{尤度比 χ²}}` = x, df = df, p = pchisq(x, df, lower.tail = FALSE), `Cox-Snell R²` = cs, `Nagelkerke R²` = cs / (1 - exp(-fit$null.deviance / n)), AIC = AIC(fit), `{{的中率 (%)}}` = 100 * mean((fitted(fit) >= 0.5) == (m$y == 1)), n = n, `y = 1` = sum(m$y)))",
            "  cat(\"VIF\\n\"); print(vif(model.matrix(fit)[, -1, drop = FALSE]))")) },
    stop("rx_analysis: ", t))
  L
}

build_rscript <- function(df, items, data_name, app_version, date = "") {
  numcols <- new.env()
  body <- character(0)
  computed <- NULL; words <- list()
  for (k in seq_along(items)) {
    it <- items[[k]]; req <- it$req
    if (length(req$computed)) computed <- req$computed
    res <- tryCatch({ d2 <- if (length(req$computed)) add_computed(df, req$computed) else df; run_analysis(d2, req) }, error = function(e) list(ok = FALSE, message = conditionMessage(e)))
    wc <- ""
    if (identical(req$type, "textmine")) {                             # 語に分けた結果（画面から届く）を、データの列として渡す
      wc <- paste0(tr_("解析"), k, tr_("_単語")); d2 <- if (length(req$computed)) add_computed(df, req$computed) else df; w <- rep(NA_character_, nrow(df))
      w[apply_filter(d2, req$filter)] <- vapply(req$docs %||% list(), function(d) paste(unlist(d), collapse = "|"), ""); words[[wc]] <- w
    }
    code <- if (isTRUE(res$ok)) rx_analysis(req, res, numcols, wc) else character(0)
    body <- c(body, "", sprintf("# ---- %d. %s", k, rx_cmt(it$name)), sprintf("cat(%s)", rx_s(sprintf("\n==== %d. %s ====\n", k, rx_cmt(it$name)))), "local({", rx_filter(req$filter), code, rx_appvals(res), "})")
  }
  comp <- if (length(computed)) rx_computed(computed, numcols) else character(0)
  head <- c(sprintf(tr_("# CrossTab Studio %s で書き出した R のコード（%s）"), app_version, date),
            tr_("# アプリの解析を、R の標準の関数で計算し直して確かめるためのものです（Excel ブックと同じく、計算の確かめに使います）。"),
            tr_("# 使い方：このファイルと「解析用データ.csv」を同じフォルダーに置き、R（RStudio など）で作業フォルダーをそのフォルダーにしてから、全体を実行します。"),
            tr_("#        各解析の最後に「>> アプリの値」を表示するので、その上に出る R の結果と見比べてください。"),
            tr_("# 追加のパッケージは使いません。"),
            "",
            sprintf("d <- read.csv(%s, fileEncoding = \"UTF-8-BOM\", check.names = FALSE, na.strings = \"\", colClasses = \"character\")", rx_s(data_name)),
            "",
            tr_("# 選択肢をまとめる：map は「表示する名前 = 元の回答」の一覧。一覧にない回答（外した選択肢・無回答）は欠損にする"),
            "cat_var <- function(x, map) { out <- rep(NA_character_, length(x)); for (lb in names(map)) out[!is.na(x) & x %in% map[[lb]]] <- lb; factor(out, levels = names(map)) }",
            tr_("# 段階の得点：pts は選択肢の並びごとの点。省略すると先頭の選択肢を最も高い点にする（5 段階なら 5〜1 点）"),
            "score <- function(f, pts = rev(seq_len(nlevels(f)))) pts[as.integer(f)]",
            tr_("# 複数回答：回答者 × 選択肢の TRUE / FALSE の行列（無回答は NA）"),
            "multi_mat <- function(x, map, delim) {",
            "  M <- matrix(FALSE, length(x), length(map), dimnames = list(NULL, names(map)))",
            "  for (i in seq_along(x)) { if (is.na(x[i])) { M[i, ] <- NA; next }; t <- trimws(strsplit(x[i], delim, fixed = TRUE)[[1]]); for (lb in names(map)) M[i, lb] <- any(t %in% map[[lb]]) }",
            "  M",
            "}")
  list(script = paste(c(head, rx_funs(c(comp, body)), comp, body, ""), collapse = "\n"), numcols = as.list(numcols), words = words)
}

# データ：元の列（文字のまま）に、数値の列の直した値（「列番号_数値」）を足した CSV
rscript_data <- function(df, numcols, words = list()) {
  out <- df
  for (nm in names(numcols)) { s <- numcols[[nm]]; j <- as.integer(s$col); if (j <= ncol(df) && !is.numeric(df[[j]])) out[[paste0(j, tr_("_数値"))]] <- numeric_values(df[[j]], s$fix, s$unit) else if (j <= ncol(df)) out[[paste0(j, tr_("_数値"))]] <- df[[j]] }
  for (nm in names(words)) out[[nm]] <- words[[nm]]
  out
}
csv_text <- function(df) {
  esc <- function(x) { x <- as.character(x); x[is.na(x)] <- ""; ifelse(grepl("[\",\r\n]", x), paste0("\"", gsub("\"", "\"\"", x), "\""), x) }
  lines <- c(paste(esc(names(df)), collapse = ","), do.call(paste, c(lapply(df, esc), sep = ",")))
  paste0("\ufeff", paste(lines, collapse = "\r\n"), "\r\n")
}
