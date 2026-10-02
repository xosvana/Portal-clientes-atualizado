/* Portal VIC Brands — comportamentos de interface */
(function () {
	function csrf() {
		if (document.body.dataset.csrf) return document.body.dataset.csrf;
		var i = document.querySelector('input[name=csrf]');
		return i ? i.value : '';
	}
	function closestEl(t, sel) { var el = t && t.nodeType === 1 ? t : (t && t.parentElement); return el ? el.closest(sel) : null; }
	function postJSON(url, body) {
		return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ csrf: csrf() }, body)) })
			.then(function (r) { return r.json(); });
	}

	/* ---- Menu mobile ------------------------------------------------ */
	var burger = document.querySelector('[data-burger]');
	if (burger) burger.addEventListener('click', function () { document.body.classList.toggle('menu-open'); });

	/* ---- Toggle genérico (ex.: "+ Nova nota") ------------------------ */
	document.addEventListener('click', function (e) {
		var t = e.target.closest('[data-toggle]');
		if (!t) return;
		var el = document.getElementById(t.dataset.toggle);
		if (!el) return;
		el.hidden = !el.hidden;
		if (!el.hidden) { var f = el.querySelector('textarea, input:not([type=hidden])'); if (f) f.focus(); }
	});

	/* ---- Seletor de status com bolinha colorida ---------------------- */
	var SEL_STATUS = '[data-sel-status], [data-status-id], [data-passo-status]';
	var CORES_PASSO = { pendente: '#bdbdbd', andamento: '#e8652b', concluido: '#3e8e41' };
	function corDoStatus(v, passo) {
		if (passo) return CORES_PASSO[v] || '#bdbdbd';
		return getComputedStyle(document.documentElement).getPropertyValue('--st-' + v).trim() || '#bdbdbd';
	}
	function fecharListas(menos) {
		document.querySelectorAll('.csel__lista').forEach(function (l) {
			if (l === menos) return;
			l.hidden = true;
			var wrap = l.cselWrap || l.parentElement;
			if (wrap) {
				wrap.classList.remove('csel--aberto');
				if (l.cselWrap) { wrap.appendChild(l); l.cselWrap = null; }   /* volta pra dentro do .csel */
			}
		});
	}
	/* A lista abre presa na tela (position:fixed) pra não ser cortada pela caixa do passo/card.
	   Ela vai pro <body> enquanto está aberta: o card do calendário usa transform no hover, e
	   transform vira containing block — dentro dele o "fixed" se perde e a lista some atrás. */
	function abrirLista(btn, lista) {
		var wrap = lista.parentElement;
		if (wrap && wrap.classList.contains('csel')) {
			lista.cselWrap = wrap;
			document.body.appendChild(lista);
		}
		var r = btn.getBoundingClientRect();
		lista.style.visibility = 'hidden';
		lista.style.position = 'fixed';
		lista.style.minWidth = r.width + 'px';
		lista.hidden = false;
		var alt = lista.offsetHeight, larg = lista.offsetWidth;
		var abaixo = window.innerHeight - r.bottom - 8;
		var top = ( abaixo >= alt || r.top - 8 < alt ) ? r.bottom + 4 : r.top - alt - 4;
		var left = r.left;
		if (left + larg > window.innerWidth - 8) left = r.right - larg;
		lista.style.top = Math.max(8, Math.min(top, window.innerHeight - alt - 8)) + 'px';
		lista.style.left = Math.max(8, left) + 'px';
		lista.style.right = 'auto';
		lista.style.visibility = '';
		var dono = lista.cselWrap || lista.parentElement;
		if (dono) dono.classList.add('csel--aberto');
	}
	function montarSelect(sel) {
		if (sel.dataset.csel) return;
		sel.dataset.csel = '1';
		var passo = sel.hasAttribute('data-passo-status');
		var wrap = document.createElement('div');
		wrap.className = 'csel' + (passo ? ' csel--passo' : '');
		sel.parentNode.insertBefore(wrap, sel);
		wrap.appendChild(sel);
		sel.classList.add('csel__nativo');

		var btn = document.createElement('button');
		btn.type = 'button';
		btn.className = 'csel__btn';
		btn.innerHTML = '<span class="csel__dot"></span><span class="csel__txt"></span><span class="csel__seta">▾</span>';

		var lista = document.createElement('div');
		lista.className = 'csel__lista';
		lista.hidden = true;
		Array.prototype.forEach.call(sel.options, function (o) {
			var b = document.createElement('button');
			b.type = 'button';
			b.className = 'csel__op';
			b.dataset.val = o.value;
			b.innerHTML = '<span class="csel__dot" style="background:' + corDoStatus(o.value, passo) + '"></span><span>' + o.textContent + '</span>';
			lista.appendChild(b);
		});
		wrap.appendChild(btn);
		wrap.appendChild(lista);

		function sync() {
			var cor = corDoStatus(sel.value, passo);
			var op = sel.options[sel.selectedIndex];
			btn.querySelector('.csel__dot').style.background = cor;
			btn.querySelector('.csel__txt').textContent = op ? op.textContent : '';
			btn.style.borderColor = cor;
			if (passo) btn.style.color = cor;
			lista.querySelectorAll('.csel__op').forEach(function (b) { b.classList.toggle('is-sel', b.dataset.val === sel.value); });
		}
		btn.addEventListener('click', function (e) {
			e.preventDefault(); e.stopPropagation();
			var vai = lista.hidden;
			fecharListas(lista);
			if (vai) abrirLista(btn, lista); else fecharListas(null);
		});
		lista.addEventListener('click', function (e) {
			var op = e.target.closest('.csel__op');
			if (!op) return;
			e.preventDefault(); e.stopPropagation();
			fecharListas(null);
			if (sel.value === op.dataset.val) return;
			sel.value = op.dataset.val;
			sync();
			sel.dispatchEvent(new Event('change', { bubbles: true }));
		});
		sel.addEventListener('change', sync);
		sel.addEventListener('csel:sync', sync); /* atualizar sem disparar novo salvamento */
		sync();
	}
	function montarSelects(scope) { (scope || document).querySelectorAll(SEL_STATUS).forEach(montarSelect); }
	montarSelects();
	document.addEventListener('click', function (e) { if (!e.target.closest('.csel')) fecharListas(null); });
	document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fecharListas(null); });
	window.addEventListener('scroll', function (e) {
		if (e.target && e.target.classList && e.target.classList.contains('csel__lista')) return;
		fecharListas(null);
	}, true);
	window.addEventListener('resize', function () { fecharListas(null); });

	/* ---- Clientes: busca por nome + filtro por plano ----------------- */
	var listaClientes = document.getElementById('lista-clientes');
	if (listaClientes) {
		var busca = document.getElementById('busca-cliente');
		var fplano = document.getElementById('filtro-plano');
		var contador = document.getElementById('clientes-contador');
		function filtrarClientes() {
			var q = (busca && busca.value || '').trim().toLowerCase();
			var p = fplano && fplano.value || '';
			var n = 0;
            listaClientes.querySelectorAll('.cliente').forEach(function (li) {
				var ok = (!q || (li.dataset.nome || '').indexOf(q) >= 0) && (!p || li.dataset.plano === p);
				li.hidden = !ok;
				if (ok) n++;
			});
			if (contador) contador.textContent = n + (n === 1 ? ' cliente' : ' clientes');
		}
		if (busca) busca.addEventListener('input', filtrarClientes);
		if (fplano) fplano.addEventListener('change', filtrarClientes);
		filtrarClientes();
	}

	/* ---- Jornada: status do passo, arquivos e arrastar-e-soltar ------ */
	/* o seletor de status fica dentro do <summary>: não deixa o clique abrir/fechar o passo */
	['click', 'mousedown', 'keydown'].forEach(function (ev) {
		document.addEventListener(ev, function (e) {
			if (e.target.closest && e.target.closest('.csel, [data-passo-status]')) e.stopPropagation();
		});
	});
	document.addEventListener('change', function (e) {
		var sel = e.target.closest && e.target.closest('[data-passo-status]');
		if (sel) {
			var li = sel.closest('.jpasso');
			var det = sel.closest('.jpasso__det');
			sel.disabled = true;
			postJSON('jornada_passo.php', { cliente_id: sel.dataset.cliente, sessao: sel.dataset.sessao, passo: sel.dataset.passo, status: sel.value })
				.then(function (j) {
					sel.disabled = false;
					if (!j || !j.ok) { alert((j && j.erro) || 'Não foi possível salvar.'); return; }
					li.className = 'jpasso is-' + (j.status === 'concluido' ? 'ok' : (j.status === 'andamento' ? 'and' : 'lock'));
					if (det && det.open) det.setAttribute('open', '');
					var num = li.querySelector('.jpasso__num');
					if (num) num.textContent = j.status === 'concluido' ? '✔' : (li.dataset.num || '•');
					/* o próximo passo entrou em andamento? reflete na tela */
					if (j.proximo) {
						var prox = document.querySelector('[data-passo-status][data-sessao="' + sel.dataset.sessao + '"][data-passo="' + j.proximo.passo + '"]');
						if (prox) {
							prox.value = j.proximo.status;
							prox.dispatchEvent(new Event('csel:sync'));
							var pli = prox.closest('.jpasso');
							if (pli) {
								pli.className = 'jpasso is-and';
								var pn = pli.querySelector('.jpasso__num');
								if (pn) pn.textContent = pli.dataset.num || '•';
							}
						}
					}
					atualizarContadoresJornada();
				}).catch(function () { sel.disabled = false; alert('Falha de conexão.'); });
			return;
		}
		var tg = e.target.closest && e.target.closest('[data-jarq-toggle]');
		if (tg) {
			var item = tg.closest('.jarq');
			item.classList.toggle('is-ok', tg.checked);
			postJSON('jornada_arquivo_acao.php', { id: item.dataset.jarq, acao: 'toggle', concluido: tg.checked ? 1 : 0 })
				.then(function (j) { if (!j || !j.ok) { tg.checked = !tg.checked; item.classList.toggle('is-ok', tg.checked); alert((j && j.erro) || 'Não foi possível salvar.'); } })
				.catch(function () { alert('Falha de conexão.'); });
		}
	});
	document.addEventListener('click', function (e) {
		var del = e.target.closest('[data-jarq-del]');
		if (!del) return;
		if (!confirm('Excluir este arquivo?')) return;
		var item = del.closest('.jarq');
		postJSON('jornada_arquivo_acao.php', { id: item.dataset.jarq, acao: 'excluir' }).then(function (j) {
			if (!j || !j.ok) { alert((j && j.erro) || 'Não foi possível excluir.'); return; }
			item.remove();
		}).catch(function () { alert('Falha de conexão.'); });
	});

	/* contadores das sessões da jornada (x/y) e o resumo do topo */
	function atualizarContadoresJornada() {
		var resumo = [];
		document.querySelectorAll('.jornada .jsec').forEach(function (sec) {
			var tag = sec.querySelector('.jsec__tag');
			var nome = sec.querySelector('.jsec__nome');
			if (!tag || !nome) return;
			if (tag.textContent.indexOf('item') < 0) {
				var passos = sec.querySelectorAll('.jpasso').length;
				var ok = sec.querySelectorAll('.jpasso.is-ok').length;
				tag.textContent = ok + '/' + passos;
				sec.classList.toggle('is-ok', passos > 0 && ok === passos);
			}
			resumo.push(nome.textContent + ' <strong>' + tag.textContent.replace(/ item.*/, '') + '</strong>');
		});
		var r = document.querySelector('.jornada-wrap__resumo');
		if (r) r.innerHTML = resumo.join(' · ');
	}

	/* dropzone dos passos da jornada */
	function dropLista(form) {
		var input = form.querySelector('[data-drop-input]');
		var lista = form.querySelector('[data-drop-lista]');
		if (!lista) return;
		var n = input.files ? input.files.length : 0;
		lista.textContent = n ? n + (n === 1 ? ' arquivo pronto pra enviar' : ' arquivos prontos pra enviar') : '';
	}
	document.addEventListener('click', function (e) {
		var esc = e.target.closest('[data-drop-escolher]');
		if (esc) { e.preventDefault(); esc.closest('[data-dropzone]').querySelector('[data-drop-input]').click(); }
	});
	document.addEventListener('change', function (e) {
		var inp = e.target;
		if (inp.matches && inp.matches('[data-drop-input]')) dropLista(inp.closest('[data-dropzone]'));
	});
	document.addEventListener('dragover', function (e) {
		var z = closestEl(e.target, '[data-dropzone]');
		if (!z || !e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') < 0) return;
		e.preventDefault(); z.classList.add('is-drop');
	});
	document.addEventListener('dragleave', function (e) {
		var z = closestEl(e.target, '[data-dropzone]');
		if (z && !z.contains(e.relatedTarget)) z.classList.remove('is-drop');
	});
	document.addEventListener('drop', function (e) {
		var z = closestEl(e.target, '[data-dropzone]');
		if (!z || !e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
		e.preventDefault(); z.classList.remove('is-drop');
		var input = z.querySelector('[data-drop-input]');
		var dt = new DataTransfer();
		Array.prototype.forEach.call(input.files || [], function (f) { dt.items.add(f); });
		Array.prototype.forEach.call(e.dataTransfer.files, function (f) { dt.items.add(f); });
		input.files = dt.files;
		dropLista(z);
	});

	/* ---- Metas (checklist por cliente / por pessoa da equipe) -------- */
	document.addEventListener('click', function (e) {
		var abrir = e.target.closest('[data-chk-abrir]');
		if (abrir) {
			var d = abrir.closest('.chk__item').querySelector('.chk__desc');
			if (d) { d.hidden = !d.hidden; if (!d.hidden) { var ta = d.querySelector('textarea'); if (ta) ta.focus(); } }
			return;
		}
		var salvar = e.target.closest('[data-chk-salvar]');
		if (salvar) {
			var li = salvar.closest('.chk__item');
			var ta2 = li.querySelector('[data-chk-descricao]');
			var ok = li.querySelector('.chk__ok');
			salvar.disabled = true;
			postJSON('checklist_acao.php', { id: li.dataset.chk, acao: 'descricao', descricao: ta2 ? ta2.value : '' }).then(function (j) {
				salvar.disabled = false;
				if (!j || !j.ok) { alert((j && j.erro) || 'Não foi possível salvar.'); return; }
				if (ok) { ok.hidden = false; setTimeout(function () { ok.hidden = true; }, 2000); }
				var marca = li.querySelector('.chk__txt small');
				if (j.descricao && !marca) { marca = document.createElement('small'); marca.textContent = '✎'; li.querySelector('.chk__txt').appendChild(marca); }
				if (!j.descricao && marca) marca.remove();
			}).catch(function () { salvar.disabled = false; alert('Falha de conexão.'); });
		}
	});
	document.addEventListener('change', function (e) {
		var cb = e.target.closest && e.target.closest('[data-chk-toggle]');
		if (!cb) return;
		var li = cb.closest('.chk__item');
		li.classList.toggle('is-feito', cb.checked);
		atualizaContador(li);
		postJSON('checklist_acao.php', { id: li.dataset.chk, acao: 'toggle', feito: cb.checked ? 1 : 0 })
			.then(function (j) { if (!j || !j.ok) { cb.checked = !cb.checked; li.classList.toggle('is-feito', cb.checked); atualizaContador(li); alert((j && j.erro) || 'Não foi possível salvar.'); } })
			.catch(function () { alert('Falha de conexão.'); });
	});
	/* nova meta sem recarregar: some na lista, campo limpo e pronto pra próxima */
	document.addEventListener('submit', function (e) {
		var form = e.target.closest('.chk__form');
		if (!form) return;
		e.preventDefault();
		var campo = form.querySelector('input[name=texto]');
		var texto = (campo.value || '').trim();
		if (!texto) { campo.focus(); return; }
		var dest = form.querySelector('input[name=cliente_id], input[name=equipe_id]');
		var corpo = { texto: texto };
		corpo[dest.name] = dest.value;
		var btn = form.querySelector('button');
		btn.disabled = true;
		postJSON('checklist_salvar.php', corpo).then(function (j) {
			btn.disabled = false;
			if (!j || !j.ok) { alert((j && j.erro) || 'Não foi possível adicionar a meta.'); campo.focus(); return; }
			var lista = (form.closest('.metas-bloco') || form.parentElement).querySelector('.chk');
			var vazio = lista.querySelector('.chk__vazio');
			if (vazio) vazio.remove();
			var li = document.createElement('li');
			li.className = 'chk__item';
			li.dataset.chk = j.id;
			li.innerHTML = '<div class="chk__row"><input type="checkbox" data-chk-toggle>' +
				'<button type="button" class="chk__txt" data-chk-abrir><span></span></button>' +
				'<button type="button" class="chk__x" data-chk-del title="Excluir meta">×</button></div>' +
				'<div class="chk__desc" hidden><textarea data-chk-descricao rows="3" placeholder="Descrição da meta — contexto, o que precisa acontecer…"></textarea>' +
				'<div class="chk__desc-acoes"><button type="button" class="btn btn--small btn--verde" data-chk-salvar>Salvar descrição</button><span class="chk__ok" hidden>salvo ✓</span></div></div>';
			li.querySelector('.chk__txt span').textContent = j.texto;
			var ultimoAberto = lista.querySelector('.chk__item.is-feito');
			lista.insertBefore(li, ultimoAberto || null);   /* antes das concluídas */
			campo.value = '';
			campo.focus();
			atualizaContador(li);
		}).catch(function () { btn.disabled = false; alert('Falha de conexão.'); });
	});

	document.addEventListener('click', function (e) {
		var b = e.target.closest('[data-chk-del]');
		if (!b) return;
		if (!confirm('Excluir este item?')) return;
		var li = b.closest('.chk__item');
		postJSON('checklist_acao.php', { id: li.dataset.chk, acao: 'excluir' }).then(function (j) {
			if (!j || !j.ok) { alert((j && j.erro) || 'Não foi possível excluir.'); return; }
			var lista = li.parentElement;
			li.remove();
			atualizaContador(lista);
		}).catch(function () { alert('Falha de conexão.'); });
	});
	function atualizaContador(el) {
		var sec = el.closest('.jsec');
		if (!sec) return;
		var itens = sec.querySelectorAll('.chk__item');
		var feitos = sec.querySelectorAll('.chk__item.is-feito').length;
		var tag = sec.querySelector('.jsec__tag');
		if (tag) tag.textContent = feitos + '/' + itens.length;
		sec.classList.toggle('is-ok', itens.length > 0 && feitos === itens.length);
	}

	/* ---- Notificações (painel do sino) ------------------------------ */
	var notif = document.getElementById('notif');
	if (notif) {
		var painel = document.getElementById('notif-painel');
		var carregado = false;
		function fecharNotif() { painel.hidden = true; notif.classList.remove('is-open'); }
		notif.querySelector('[data-notif]').addEventListener('click', function (e) {
			e.stopPropagation();
			if (!painel.hidden) { fecharNotif(); return; }
			painel.hidden = false;
			notif.classList.add('is-open');
			if (carregado) return;
			fetch(document.body.dataset.notifUrl || 'notificacoes.php', { credentials: 'same-origin' })
				.then(function (r) { return r.text(); })
				.then(function (html) {
					painel.innerHTML = html;
					carregado = true;
					var b = notif.querySelector('.notif__badge');
					if (b) b.remove();
				})
				.catch(function () { painel.innerHTML = '<p class="muted notif__vazio">Não consegui carregar.</p>'; });
		});
		document.addEventListener('click', function (e) {
			if (painel.hidden) return;
			if (e.target.closest('[data-notif-fechar]')) { fecharNotif(); return; }
			if (!e.target.closest('#notif')) fecharNotif();
		});
		document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fecharNotif(); });
	}

	/* ---- Modais ---------------------------------------------------- */
	function openModal(id, trigger) {
		var m = document.getElementById(id);
		if (!m) return;
		m.hidden = false;
		document.body.classList.add('modal-open');
		var first = m.querySelector('input:not([type=hidden]), select, textarea');
		if (first) setTimeout(function () { first.focus(); }, 50);
	}
	function closeModal(m) { m.hidden = true; document.body.classList.remove('modal-open'); }
	document.addEventListener('click', function (e) {
		var t = e.target.closest('[data-modal]');
		if (t) { e.preventDefault(); e.stopPropagation(); openModal(t.dataset.modal, t); return; }
		var c = e.target.closest('[data-close]');
		if (c) { closeModal(c.closest('.modal')); return; }
		if (e.target.classList && e.target.classList.contains('modal')) closeModal(e.target);
	});
	document.addEventListener('keydown', function (e) {
		if (e.key === 'Escape') document.querySelectorAll('.modal:not([hidden])').forEach(closeModal);
	});

	/* ---- Calendário: abrir demanda (modal via fetch ou página) ------- */
	var calSec = document.querySelector('[data-cal-admin]');
	var modalTarefa = document.getElementById('modal-tarefa');
	var dragging = false;
	function abrirTarefa(url) {
		var box = document.getElementById('modal-tarefa-conteudo');
		box.innerHTML = '<p class="muted" style="padding:2rem">Carregando…</p>';
		modalTarefa.hidden = false;
		document.body.classList.add('modal-open');
		fetch(url, { credentials: 'same-origin' }).then(function (r) { return r.text(); }).then(function (html) {
			box.innerHTML = html;
			box.scrollTop = 0;
			montarSelects(box);
			autosaveIniciar(box);
			linksCampos(box);
			var fTar = box.querySelector("#form-tarefa-full"); if (fTar) filtrarCalendarios(fTar);
			var d = box.querySelector('.descricao');
			if (d && !d.querySelector('.slide')) { var a = d.querySelector('[data-add-slide]'); if (a) a.click(); }
			var first = box.querySelector('input:not([type=hidden]), select, textarea');
			if (first && !box.querySelector('.equipe-form')) setTimeout(function () { first.focus(); }, 50);
		}).catch(function () { box.innerHTML = '<div style="padding:2rem"><button type="button" class="modal__close" data-close>×</button><p class="erro">Não consegui carregar a demanda.</p></div>'; });
	}
	var volta = calSec ? encodeURIComponent(calSec.dataset.volta || 'calendario.php') : '';
	if (calSec && modalTarefa && calSec.dataset.abrir && calSec.dataset.abrir !== '0') abrirTarefa('tarefa_form.php?id=' + calSec.dataset.abrir + '&volta=' + volta);

	function abrirCard(card) {
		if (calSec && modalTarefa && card.hasAttribute('data-tarefa-modal')) abrirTarefa('tarefa_form.php?id=' + card.dataset.id + '&volta=' + volta);
		else if (card.dataset.href) location.href = card.dataset.href;
	}
	document.addEventListener('click', function (e) {
		var nova = e.target.closest('[data-tarefa-nova]');
		if (nova && calSec && modalTarefa) {
			e.preventDefault();
			abrirTarefa('tarefa_form.php?id=0&data=' + (nova.dataset.novaData || '') + '&cliente=' + (calSec.dataset.clientePadrao || 0) + '&status=' + (nova.dataset.novaStatus || '') + '&volta=' + volta);
			return;
		}
		var card = e.target.closest('.tarefa[data-href]');
		if (!card || e.target.closest('.tarefa__acoes')) return;
		e.preventDefault();
		if (dragging) return;
		abrirCard(card);
	});
	document.addEventListener('keydown', function (e) {
		if (e.key !== 'Enter' || !e.target.matches || !e.target.matches('.tarefa[data-href]')) return;
		e.preventDefault(); abrirCard(e.target);
	});

	/* ---- Card: mudar status / excluir ao passar o mouse -------------- */
	document.addEventListener('change', function (e) {
		var sel = e.target.closest && e.target.closest('[data-status-id]');
		if (!sel) return;
		var card = sel.closest('.tarefa'), antigo = null;
		card.className.split(' ').forEach(function (c) { if (c.indexOf('tarefa--') === 0) antigo = c; });
		card.classList.add('is-saving');
		postJSON('tarefa_acao.php', { acao: 'status', id: sel.dataset.statusId, status: sel.value }).then(function (j) {
			card.classList.remove('is-saving');
			if (!j || !j.ok) { alert((j && j.erro) || 'Não foi possível mudar o status.'); return; }
			if (antigo) card.classList.remove(antigo);
			card.classList.add('tarefa--' + j.status);
			var lbl = card.querySelector('[data-status-label]');
			if (lbl) { var em = lbl.querySelector('em'); lbl.textContent = j.label; if (em) { lbl.appendChild(document.createTextNode(' · ')); lbl.appendChild(em); } }
		}).catch(function () { card.classList.remove('is-saving'); alert('Falha de conexão.'); });
	});
	document.addEventListener('click', function (e) {
		var b = e.target.closest('[data-del-id]');
		if (!b) return;
		e.preventDefault(); e.stopPropagation();
		if (!confirm('Excluir esta demanda, suas imagens e comentários?')) return;
		var card = b.closest('.tarefa');
		card.classList.add('is-saving');
		postJSON('tarefa_acao.php', { acao: 'excluir', id: b.dataset.delId }).then(function (j) {
			if (!j || !j.ok) { card.classList.remove('is-saving'); alert((j && j.erro) || 'Não foi possível excluir.'); return; }
			card.remove();
		}).catch(function () { card.classList.remove('is-saving'); alert('Falha de conexão.'); });
	});

	/* ---- "Ver mais": dia do calendário e coluna do kanban ----------- */
	function calCaixa(el) { return el && el.closest ? el.closest('.cal__dia, .kanban__col') : null; }
	function calAtualizaMais(caixa) {
		if (!caixa) return;
		var itens = caixa.querySelector('.cal__itens, .kanban__itens');
		var btn = caixa.querySelector('[data-cal-mais]');
		if (!itens || !btn) return;
		var lim = parseInt(itens.getAttribute('data-limite') || '0', 10);
		var n = itens.querySelectorAll('.tarefa').length - lim;
		var aberto = !itens.classList.contains('is-cortado');
		if (n <= 0) { itens.classList.remove('is-cortado'); btn.hidden = true; return; }
		btn.hidden = false;
		btn.querySelector('[data-cal-mais-txt]').textContent = aberto ? 'ver menos ▴' : '+' + n + ' ver mais';
	}
	/* ---- Calendário em tela inteira --------------------------------- */
	function cheiaTexto() {
		var t = document.querySelector('[data-cal-cheia-txt]');
		if (t) t.textContent = document.body.classList.contains('cal-cheia') ? '⤡ Sair da tela cheia' : '⤢ Tela cheia';
	}
	function sairCheia() {
		document.body.classList.remove('cal-cheia');
		if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
		cheiaTexto();
	}
	document.addEventListener('click', function (e) {
		if (!e.target.closest('[data-cal-cheia]')) return;
		if (document.body.classList.contains('cal-cheia')) { sairCheia(); return; }
		document.body.classList.add('cal-cheia');
		/* tela cheia de verdade quando o navegador deixa; se não, a página só se expande */
		var el = document.documentElement;
		if (el.requestFullscreen) el.requestFullscreen().catch(function () {});
		cheiaTexto();
	});
	document.addEventListener('fullscreenchange', function () {
		if (!document.fullscreenElement) { document.body.classList.remove('cal-cheia'); cheiaTexto(); }
	});
	document.addEventListener('keydown', function (e) {
		if (e.key === 'Escape' && document.body.classList.contains('cal-cheia') && !document.fullscreenElement) sairCheia();
	});

	/* ---- Selecionar várias demandas arrastando o mouse no vazio ------ */
	var barraSel = null;
	function cardsSel() { return Array.prototype.slice.call(document.querySelectorAll('.tarefa.is-picked')); }
	function idsSel() { return cardsSel().map(function (c) { return c.dataset.id; }); }
	function picks() { return cardsSel(); }
	function opcoesStatus() {
		var sel = document.querySelector('.tarefa__sel');
		if (!sel) return null;
		var s = document.createElement('select');
		s.className = 'selmulti__status';
		s.innerHTML = '<option value="">Mudar status…</option>' +
			Array.prototype.map.call(sel.options, function (o) { return '<option value="' + o.value + '">' + o.textContent + '</option>'; }).join('');
		return s;
	}
	function montarBarra() {
		barraSel = document.createElement('div');
		barraSel.className = 'selmulti';
		barraSel.innerHTML = '<span class="selmulti__n"></span>';
		var st = opcoesStatus();
		if (st) {
			barraSel.appendChild(st);
			st.addEventListener('change', function () {
				if (!st.value) return;
				var ids = idsSel(), cards = cardsSel(), novo = st.value;
				st.value = '';
				cards.forEach(function (c) { c.classList.add('is-saving'); });
				postJSON('tarefa_acao.php', { acao: 'status', ids: ids, status: novo }).then(function (j) {
					cards.forEach(function (c) { c.classList.remove('is-saving'); });
					if (!j || !j.ok) { alert((j && j.erro) || 'Não foi possível mudar o status.'); return; }
					cards.forEach(function (c) {
						c.className.split(' ').forEach(function (k) { if (k.indexOf('tarefa--') === 0) c.classList.remove(k); });
						c.classList.add('tarefa--' + j.status);
						var lbl = c.querySelector('[data-status-label]'); if (lbl) lbl.textContent = j.label;
						var s2 = c.querySelector('[data-status-id]');
						if (s2) { s2.value = j.status; s2.dispatchEvent(new CustomEvent('csel:sync')); }
					});
					limparSel();
				}).catch(function () { cards.forEach(function (c) { c.classList.remove('is-saving'); }); alert('Falha de conexão.'); });
			});
		}
		/* mover a seleção pra um calendário (só aparece se a página listar calendários) */
		var chips = document.querySelector('.calchips');
		if (chips && document.querySelector('[data-del-id]')) {
			/* a demanda pode estar em vários calendários: adicionar num, tirar de um, ou tirar de todos */
			var mv = document.createElement('select');
			mv.className = 'selmulti__status';
			var nomesCal = [];
			chips.querySelectorAll('a.chip[href*="cal="]').forEach(function (a) {
				var m = a.getAttribute('href').match(/[?&]cal=(-?\d+)/);
				if (!m || m[1] === '-1') return;
				nomesCal.push({ id: m[1], nome: a.textContent.replace(/\s*\d+\s*$/, '').trim() });
			});
			var ops = '<option value="">Calendários…</option><optgroup label="Adicionar a">';
			nomesCal.forEach(function (c) { ops += '<option value="adicionar:' + c.id + '">＋ ' + c.nome + '</option>'; });
			ops += '</optgroup><optgroup label="Tirar de">';
			nomesCal.forEach(function (c) { ops += '<option value="remover:' + c.id + '">− ' + c.nome + '</option>'; });
			ops += '</optgroup><option value="limpar:0">— tirar de todos os calendários —</option>';
			mv.innerHTML = ops;
			mv.addEventListener('change', function () {
				if (mv.value === '') return;
				var partes = mv.value.split(':');
				var ids = idsSel(), cards = cardsSel();
				mv.value = '';
				cards.forEach(function (c) { c.classList.add('is-saving'); });
				postJSON('tarefa_acao.php', { acao: 'calendario', modo: partes[0], calendario_id: partes[1], ids: ids }).then(function (j) {
					cards.forEach(function (c) { c.classList.remove('is-saving'); });
					if (!j || !j.ok) { alert((j && j.erro) || 'Não foi possível mudar os calendários.'); return; }
					var verbo = j.modo === 'adicionar' ? ' → + ' : (j.modo === 'remover' ? ' → − ' : ' → ');
					statusSalvo(j.n + ' demanda(s)' + verbo + (j.nome || 'sem calendário'));
					location.reload();
				}).catch(function () { cards.forEach(function (c) { c.classList.remove('is-saving'); }); alert('Falha de conexão.'); });
			});
			barraSel.appendChild(mv);
		}
		if (document.querySelector('[data-del-id]')) {
			var del = document.createElement('button');
			del.type = 'button'; del.className = 'selmulti__del'; del.textContent = '🗑 Excluir';
			del.addEventListener('click', function () {
				var ids = idsSel(), cards = cardsSel();
				if (!confirm('Excluir ' + ids.length + (ids.length === 1 ? ' demanda' : ' demandas') + ', com imagens e comentários?')) return;
				cards.forEach(function (c) { c.classList.add('is-saving'); });
				postJSON('tarefa_acao.php', { acao: 'excluir', ids: ids }).then(function (j) {
					if (!j || !j.ok) { cards.forEach(function (c) { c.classList.remove('is-saving'); }); alert((j && j.erro) || 'Não foi possível excluir.'); return; }
					var caixas = cards.map(calCaixa);
					cards.forEach(function (c) { c.remove(); });
					caixas.forEach(calAtualizaMais);
					atualizaBarra();
				}).catch(function () { cards.forEach(function (c) { c.classList.remove('is-saving'); }); alert('Falha de conexão.'); });
			});
			barraSel.appendChild(del);
		}
		var limpar = document.createElement('button');
		limpar.type = 'button'; limpar.className = 'selmulti__limpar'; limpar.textContent = 'Limpar';
		limpar.addEventListener('click', limparSel);
		barraSel.appendChild(limpar);
		document.body.appendChild(barraSel);
	}
	function limparSel() {
		cardsSel().forEach(function (c) { c.classList.remove('is-picked'); });
		atualizaBarra();
	}
	function atualizaBarra() {
		var n = cardsSel().length;
		document.body.classList.toggle('sel-ativa', n > 0);
		if (!n) { if (barraSel) barraSel.hidden = true; return; }
		if (!barraSel) montarBarra();
		barraSel.hidden = false;
		barraSel.querySelector('.selmulti__n').textContent = n + (n === 1 ? ' selecionada' : ' selecionadas');
	}
	/* Ctrl/⌘ + clique no card marca/desmarca sem abrir a demanda */
	document.addEventListener('click', function (e) {
		if (!(e.ctrlKey || e.metaKey)) return;
		var card = e.target.closest('.tarefa');
		if (!card || !podeSelecionar()) return;
		e.preventDefault(); e.stopPropagation();
		card.classList.toggle('is-picked');
		atualizaBarra();
	}, true);
	document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && cardsSel().length) limparSel(); });

	/* laço: segura o botão num espaço vazio e arrasta por cima dos cards */
	function podeSelecionar() { return !!document.querySelector('.tarefa__sel'); }
	var laco = null, laco0 = null, lacoSoma = false, lacoMoveu = false, lacoAgora = false;
	document.addEventListener('mousedown', function (e) {
		if (e.button !== 0 || !podeSelecionar()) return;
		if (!e.target.closest('.section--cal')) return;
		if (e.target.closest('.tarefa, button, a, select, input, textarea, label, .csel, .modal, .toolbar')) return;
		laco0 = { x: e.clientX, y: e.clientY };
		lacoSoma = e.shiftKey || e.ctrlKey || e.metaKey;
		lacoMoveu = false;
	});
	document.addEventListener('mousemove', function (e) {
		if (!laco0) return;
		if (!lacoMoveu) {
			if (Math.abs(e.clientX - laco0.x) < 5 && Math.abs(e.clientY - laco0.y) < 5) return;
			lacoMoveu = true;
			if (!lacoSoma) limparSel();
			laco = document.createElement('div');
			laco.className = 'laco';
			document.body.appendChild(laco);
			document.body.classList.add('sel-arrastando');
		}
		e.preventDefault();
		var x1 = Math.min(e.clientX, laco0.x), y1 = Math.min(e.clientY, laco0.y);
		var x2 = Math.max(e.clientX, laco0.x), y2 = Math.max(e.clientY, laco0.y);
		laco.style.left = x1 + 'px'; laco.style.top = y1 + 'px';
		laco.style.width = (x2 - x1) + 'px'; laco.style.height = (y2 - y1) + 'px';
		document.querySelectorAll('.tarefa').forEach(function (c) {
			var b = c.getBoundingClientRect();
			var pega = !(b.right < x1 || b.left > x2 || b.bottom < y1 || b.top > y2);
			if (pega) c.classList.add('is-picked');
			else if (!lacoSoma) c.classList.remove('is-picked');
		});
		atualizaBarra();
	});
	document.addEventListener('mouseup', function () {
		if (laco) { laco.remove(); laco = null; }
		document.body.classList.remove('sel-arrastando');
		if (lacoMoveu) { lacoAgora = true; setTimeout(function () { lacoAgora = false; }, 0); }
		laco0 = null; lacoMoveu = false;
	});

	/* clicar num espaço vazio do dia (mês/semana) abre aquele dia na visualização Dia */
	document.addEventListener('click', function (e) {
		if (dragging || lacoAgora) return;
		var dia = e.target.closest('.cal__dia[data-dia-url]');
		if (!dia) return;
		if (e.target.closest('.tarefa, a, button, .csel, input, select, textarea, label')) return;
		if (cardsSel().length) { limparSel(); return; }   /* clique no vazio primeiro desfaz a seleção */
		window.location.href = dia.getAttribute('data-dia-url');
	});

	document.addEventListener('click', function (e) {
		var b = e.target.closest('[data-cal-mais]');
		if (!b) return;
		e.preventDefault(); e.stopPropagation();
		var caixa = calCaixa(b), itens = caixa && caixa.querySelector('.cal__itens, .kanban__itens');
		if (!itens) return;
		itens.classList.toggle('is-cortado');
		calAtualizaMais(caixa);
	});

	/* ---- Arrastar demanda: pra outro dia (admin) ou pra outra coluna do kanban (staff) ---- */
	if (calSec) {
		var dragEl = null;
		var isAdmin = calSec.dataset.calAdmin === '1';
		var DIA = (isAdmin ? '.cal__dia[data-data], .cal__lista-dia[data-data], ' : '') + '.kanban__col[data-status]';
		document.addEventListener('dragstart', function (e) {
			var card = closestEl(e.target, '.tarefa[draggable]');
			if (!card) return;
			dragEl = card; dragging = true;
			card.classList.add('is-dragging');
			e.dataTransfer.effectAllowed = 'move';
			try { e.dataTransfer.setData('text/plain', card.dataset.id); } catch (_) {}
		});
		document.addEventListener('dragend', function () {
			if (dragEl) dragEl.classList.remove('is-dragging');
			dragEl = null;
			document.querySelectorAll('.is-over').forEach(function (d) { d.classList.remove('is-over'); });
			setTimeout(function () { dragging = false; }, 50);
		});
		document.addEventListener('dragover', function (e) {
			if (!dragEl) return;
			var dia = closestEl(e.target, DIA);
			if (!dia) return;
			e.preventDefault();
			e.dataTransfer.dropEffect = 'move';
			document.querySelectorAll('.is-over').forEach(function (d) { if (d !== dia) d.classList.remove('is-over'); });
			dia.classList.add('is-over');
		});
		document.addEventListener('dragleave', function (e) {
			var dia = closestEl(e.target, DIA);
			if (dia && !dia.contains(e.relatedTarget)) dia.classList.remove('is-over');
		});
		document.addEventListener('drop', function (e) {
			if (!dragEl) return;
			var dia = closestEl(e.target, DIA);
			if (!dia) return;
			e.preventDefault();
			var card = dragEl;
			var origem = card.parentElement;
			/* kanban: soltar numa coluna muda o status */
			if (dia.dataset.status) {
				var col = dia, status = col.dataset.status;
				var itens = col.querySelector('.kanban__itens');
				if (origem === itens) return;
				var lote = card.classList.contains('is-picked') ? cardsSel() : [card];
				if (lote.indexOf(card) < 0) lote.push(card);
				var vindos = lote.map(function (c) { return c.parentElement; });
				lote.forEach(function (c) { c.classList.add('is-saving'); itens.appendChild(c); });
				vindos.concat([ col ]).map(calCaixa).forEach(calAtualizaMais);
				postJSON('tarefa_acao.php', { acao: 'status', ids: lote.map(function (c) { return c.dataset.id; }), status: status }).then(function (j) {
					lote.forEach(function (c) { c.classList.remove('is-saving'); });
					if (!j || !j.ok) {
						lote.forEach(function (c, i) { vindos[i].appendChild(c); });
						vindos.concat([ col ]).map(calCaixa).forEach(calAtualizaMais);
						alert((j && j.erro) || 'Não foi possível mudar o status.'); return;
					}
					lote.forEach(function (c) {
						c.className.split(' ').forEach(function (k) { if (k.indexOf('tarefa--') === 0) c.classList.remove(k); });
						c.classList.add('tarefa--' + j.status);
						var lbl = c.querySelector('[data-status-label]');
						if (lbl) { var em = lbl.querySelector('em'); lbl.textContent = j.label; if (em) { lbl.appendChild(document.createTextNode(' · ')); lbl.appendChild(em); } }
						var sel = c.querySelector('[data-status-id]');
						if (sel) { sel.value = j.status; sel.dispatchEvent(new CustomEvent('csel:sync')); }
					});
					document.querySelectorAll('.kanban__col').forEach(function (c) { var n = c.querySelector('.kanban__n'); if (n) n.textContent = c.querySelectorAll('.tarefa').length; });
				}).catch(function () {
					lote.forEach(function (c, i) { c.classList.remove('is-saving'); vindos[i].appendChild(c); });
					alert('Falha de conexão.');
				});
				return;
			}
			var data = dia.dataset.data;
			var destino = dia.querySelector('.cal__itens, .cal__lista-itens') || dia;
			if (origem === destino) return;
			/* arrastando um card que está selecionado? leva a seleção inteira junto */
			var grupo = card.classList.contains('is-picked') ? cardsSel() : [card];
			if (grupo.indexOf(card) < 0) grupo.push(card);
			var origens = grupo.map(function (c) { return c.parentElement; });
			grupo.forEach(function (c) { c.classList.add('is-saving'); destino.appendChild(c); });
			origens.concat([ dia ]).map(calCaixa).forEach(calAtualizaMais);
			postJSON('tarefa_mover.php', { ids: grupo.map(function (c) { return c.dataset.id; }), data: data }).then(function (j) {
				grupo.forEach(function (c) { c.classList.remove('is-saving'); });
				if (!j || !j.ok) {
					grupo.forEach(function (c, i) { origens[i].appendChild(c); });
					origens.concat([ dia ]).map(calCaixa).forEach(calAtualizaMais);
					alert((j && j.erro) || 'Não foi possível mover.');
				}
			}).catch(function () {
				grupo.forEach(function (c, i) { c.classList.remove('is-saving'); origens[i].appendChild(c); });
				origens.concat([ dia ]).map(calCaixa).forEach(calAtualizaMais);
				alert('Falha de conexão ao mover.');
			});
		});
	}

	/* ---- Slides da descrição: "+ slide" / remover -------------------- */
	var slideK = 0;
	document.addEventListener('click', function (e) {
		var add = e.target.closest('[data-add-slide]');
		if (add) {
			var root = add.closest('.descricao');
			var novos = root.querySelector('#slides-novos'), tpl = root.querySelector('#slide-template');
			if (!novos || !tpl) return;
			var wrap = document.createElement('ol');
			wrap.innerHTML = tpl.innerHTML.replace(/__K__/g, String(slideK++));
			var li = wrap.firstElementChild;
			novos.appendChild(li);
			renumerarSlides(root);
			var ta = li.querySelector('textarea');
			if (ta) { linksCampo(ta); ta.focus(); } /* monta o realce antes do foco */
			return;
		}
		var rm = e.target.closest('[data-remove-slide]');
		if (rm) { var r = rm.closest('.descricao'); rm.closest('li').remove(); renumerarSlides(r); }
	});
	document.addEventListener('change', function (e) {
		var cb = e.target;
		if (cb instanceof HTMLInputElement && cb.type === 'checkbox' && cb.name === 'slides_remover[]') cb.closest('.slide').classList.toggle('is-removido', cb.checked);
	});
	function renumerarSlides(root) {
		var n = 1;
		root.querySelectorAll('.slide').forEach(function (s) { var num = s.querySelector('.slide__num'); if (num) num.textContent = n++; });
	}

	/* ---- Editor: texto + imagens ("+", arrastar, Ctrl+V, ×) ---------- */
	var editores = new WeakMap();
	function estado(ed) {
		if (!editores.has(ed)) editores.set(ed, { dt: new DataTransfer() });
		return editores.get(ed);
	}
	function sincronizar(ed) {
		var st = estado(ed), input = ed.querySelector('input[type=file]'), thumbs = ed.querySelector('.editor__thumbs');
		input.files = st.dt.files;
		thumbs.querySelectorAll('.thumb--nova').forEach(function (t) { t.remove(); });
		Array.prototype.forEach.call(st.dt.files, function (f, i) {
			var fig = document.createElement('figure');
			fig.className = 'thumb thumb--nova';
			var img = document.createElement('img'); img.src = URL.createObjectURL(f); img.alt = '';
			var x = document.createElement('button'); x.type = 'button'; x.className = 'thumb__x'; x.textContent = '×'; x.title = 'Remover'; x.dataset.novaIdx = i;
			fig.appendChild(img); fig.appendChild(x); thumbs.appendChild(fig);
		});
	}
	function addFiles(ed, files) {
		var st = estado(ed), n = 0;
		Array.prototype.forEach.call(files, function (f) { if (f && f.type && f.type.indexOf('image/') === 0) { st.dt.items.add(f); n++; } });
		if (n) sincronizar(ed);
	}
	document.addEventListener('click', function (e) {
		var add = e.target.closest('[data-editor-add]');
		if (add) { add.closest('[data-editor]').querySelector('input[type=file]').click(); return; }
		var x = e.target.closest('.thumb--nova .thumb__x');
		if (x) {
			var ed = x.closest('[data-editor]'), st = estado(ed), idx = parseInt(x.dataset.novaIdx, 10);
			var novo = new DataTransfer();
			Array.prototype.forEach.call(st.dt.files, function (f, i) { if (i !== idx) novo.items.add(f); });
			st.dt = novo; sincronizar(ed);
		}
	});
	document.addEventListener('change', function (e) {
		var inp = e.target;
		if (!(inp instanceof HTMLInputElement) || inp.type !== 'file' || !inp.closest('[data-editor]')) return;
		var ed = inp.closest('[data-editor]');
		/* o input é o próprio "armazém": ao escolher via diálogo, junta com o que já tinha */
		var st = estado(ed), novos = inp.files;
		var merged = new DataTransfer();
		Array.prototype.forEach.call(st.dt.files, function (f) { merged.items.add(f); });
		Array.prototype.forEach.call(novos, function (f) { if (f.type.indexOf('image/') === 0) merged.items.add(f); });
		st.dt = merged; sincronizar(ed);
	});
	document.addEventListener('change', function (e) {
		var cb = e.target;
		if (cb instanceof HTMLInputElement && cb.type === 'checkbox' && cb.closest('.thumb--salva')) cb.closest('.thumb').classList.toggle('is-removida', cb.checked);
	});
	document.addEventListener('paste', function (e) {
		var ta = closestEl(e.target, '[data-editor] textarea');
		if (!ta || !e.clipboardData) return;
		var files = [];
		Array.prototype.forEach.call(e.clipboardData.files || [], function (f) { if (f.type.indexOf('image/') === 0) files.push(f); });
		if (!files.length) return;
		e.preventDefault();
		addFiles(ta.closest('[data-editor]'), files);
	});
	document.addEventListener('dragover', function (e) {
		var ed = closestEl(e.target, '[data-editor]');
		if (!ed || !e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') < 0) return;
		e.preventDefault(); ed.classList.add('is-drop');
	});
	document.addEventListener('dragleave', function (e) {
		var ed = closestEl(e.target, '[data-editor]');
		if (ed && !ed.contains(e.relatedTarget)) ed.classList.remove('is-drop');
	});
	document.addEventListener('drop', function (e) {
		var ed = closestEl(e.target, '[data-editor]');
		if (!ed || !e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
		e.preventDefault(); ed.classList.remove('is-drop');
		addFiles(ed, e.dataTransfer.files);
	});
	/* evita que o navegador abra a imagem se soltar fora do editor */
	window.addEventListener('dragover', function (e) { if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') >= 0) e.preventDefault(); });
	window.addEventListener('drop', function (e) { if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') >= 0 && !closestEl(e.target, '[data-editor]')) e.preventDefault(); });

	/* ---- Workflow: troca de etapa em 1 clique (admin) ---------------- */
	document.addEventListener('click', function (e) {
		var b = e.target.closest('.workflow--edit .workflow__btn');
		if (!b) return;
		e.preventDefault();
		var ol = b.closest('.workflow');
		ol.classList.add('is-saving');
		postJSON('workflow_salvar.php', { cliente_id: b.dataset.clienteId, etapa: b.dataset.etapa }).then(function (j) {
			ol.classList.remove('is-saving');
			if (!j || !j.ok) { alert((j && j.erro) || 'Não foi possível salvar a etapa.'); return; }
			ol.querySelectorAll('.workflow__step').forEach(function (s, i) {
				s.classList.remove('is-done', 'is-current');
				if (i < j.index) s.classList.add('is-done');
				if (i === j.index) s.classList.add('is-current');
			});
			var wrap = ol.closest('.cliente__wf, .section--wf') || document;
			var lbl = wrap.querySelector('[data-etapa-label]');
			if (lbl) lbl.textContent = j.label;
			ol.classList.add('is-saved');
			setTimeout(function () { ol.classList.remove('is-saved'); }, 900);
		}).catch(function () { ol.classList.remove('is-saving'); alert('Falha de conexão ao salvar a etapa.'); });
	});

	/* ---- Filtros da aba Aprovação (mês + categoria) ------------------ */
	var lista = document.getElementById('lista-docs');
	if (lista) {
		var state = { mes: '', cat: '' };
		var vazio = document.getElementById('lista-vazia');
		function apply() {
			var n = 0;
			lista.querySelectorAll('.doc').forEach(function (d) {
				var ok = (!state.mes || d.dataset.mes === state.mes) && (!state.cat || d.dataset.cat === state.cat);
				d.hidden = !ok;
				if (ok) n++;
			});
			if (vazio) vazio.hidden = n !== 0;
		}
		document.querySelectorAll('.chips[data-filter]').forEach(function (group) {
			var key = group.dataset.filter;
			group.querySelectorAll('.chip').forEach(function (chip) {
				chip.addEventListener('click', function () {
					group.querySelectorAll('.chip').forEach(function (c) { c.classList.remove('is-active'); });
					chip.classList.add('is-active');
					state[key] = chip.dataset.val || '';
					apply();
				});
			});
		});
	}

	/* ---- Visualizador: fica verde quando o iframe avisa que enviou --- */
	window.addEventListener('message', function (e) {
		if (!e.data || e.data.type !== 'vic:respondido') return;
		var bar = document.getElementById('viewer-bar');
		var st = document.getElementById('viewer-status');
		if (bar) bar.classList.add('viewer__bar--ok');
		if (st) { st.className = 'status status--respondido'; st.textContent = '✔ Concluído'; }
	});

	/* ---- Olhinho da senha ------------------------------------------- */
	document.addEventListener('click', function (e) {
		var b = e.target.closest('[data-olho]');
		if (!b) return;
		var campo = b.parentElement.querySelector('input');
		if (!campo) return;
		var ver = campo.type === 'password';
		campo.type = ver ? 'text' : 'password';
		b.textContent = ver ? '🙈' : '👁';
		b.setAttribute('aria-label', ver ? 'Esconder senha' : 'Mostrar senha');
		b.setAttribute('title', ver ? 'Esconder senha' : 'Mostrar senha');
		campo.focus();
	});

	/* ---- Filtro com caixinhas (cliente / status) --------------------- */
	function mselResumo(box) {
		var marcados = box.querySelectorAll('input[type=checkbox]:checked');
		var txt = marcados.length === 0 ? 'Todos'
			: (marcados.length === 1 ? marcados[0].parentElement.textContent.trim() : marcados.length + ' selecionados');
		box.querySelector('[data-msel-resumo]').textContent = txt;
	}
	function mselFechar(box, aplicar) {
		var painel = box.querySelector('.msel__painel');
		if (painel.hidden) return;
		painel.hidden = true;
		box.querySelector('[data-msel-btn]').setAttribute('aria-expanded', 'false');
		/* só recarrega se a seleção mudou de verdade */
		if (aplicar && box.dataset.mselAntes !== mselEstado(box)) box.closest('form').submit();
	}
	function mselEstado(box) {
		return Array.prototype.map.call(box.querySelectorAll('input[type=checkbox]:checked'), function (i) { return i.value; }).join(',');
	}
	document.addEventListener('click', function (e) {
		var btn = e.target.closest('[data-msel-btn]');
		var box = e.target.closest('[data-msel]');
		if (btn && box) {
			var painel = box.querySelector('.msel__painel');
			if (painel.hidden) {
				document.querySelectorAll('[data-msel]').forEach(function (o) { if (o !== box) mselFechar(o, true); });
				box.dataset.mselAntes = mselEstado(box);
				painel.hidden = false;
				btn.setAttribute('aria-expanded', 'true');
			} else {
				mselFechar(box, true);
			}
			return;
		}
		if (e.target.closest('[data-msel-limpar]')) {
			var b = e.target.closest('[data-msel]');
			b.querySelectorAll('input[type=checkbox]').forEach(function (i) { i.checked = false; });
			mselResumo(b);
			return;
		}
		if (!box) document.querySelectorAll('[data-msel]').forEach(function (o) { mselFechar(o, true); });
	});
	document.addEventListener('change', function (e) {
		var box = e.target.closest && e.target.closest('[data-msel]');
		if (box && e.target.type === 'checkbox') mselResumo(box);
	});
	document.addEventListener('keydown', function (e) {
		if (e.key === 'Escape') document.querySelectorAll('[data-msel]').forEach(function (o) { mselFechar(o, false); });
	});

	/* ---- Calendários do cliente: criar, renomear, excluir ------------ */
	var caixaCals = document.querySelector('[data-cals]');
	if (caixaCals) {
		var clienteCals = caixaCals.getAttribute('data-cliente');
		caixaCals.addEventListener('submit', function (e) {
			var form = e.target.closest('[data-cal-novo]');
			if (!form) return;
			e.preventDefault();
			var campo = form.querySelector('input[name=nome]');
			var nome = (campo.value || '').trim();
			if (!nome) return;
			postJSON('calendario_salvar.php', { acao: 'criar', cliente_id: clienteCals, nome: nome }).then(function (j) {
				if (!j || !j.ok) { alert((j && j.erro) || 'Não foi possível criar.'); return; }
				var vazio = caixaCals.querySelector('.cal-item--vazio');
				if (vazio) vazio.remove();
				var li = document.createElement('li');
				li.className = 'cal-item';
				li.dataset.cal = j.id;
				li.innerHTML = '<span class="cal-item__nome"></span><span class="cal-item__n">0 em aberto</span>' +
					'<a class="link" href="calendario.php?cliente=' + clienteCals + '&cal=' + j.id + '">abrir</a>' +
					'<button type="button" class="link" data-cal-renomear>renomear</button>' +
					'<button type="button" class="link cal-item__del" data-cal-excluir>excluir</button>';
				li.querySelector('.cal-item__nome').textContent = j.nome;
				caixaCals.querySelector('.cals').appendChild(li);
				campo.value = ''; campo.focus();
				statusSalvo('calendário criado');
			}).catch(function () { alert('Falha de conexão.'); });
		});
		caixaCals.addEventListener('click', function (e) {
			var li = e.target.closest('.cal-item');
			if (!li) return;
			if (e.target.closest('[data-cal-renomear]')) {
				var atual = li.querySelector('.cal-item__nome').textContent;
                var novo = prompt('Novo nome do calendário:', atual);
				if (novo === null || !novo.trim() || novo.trim() === atual) return;
				postJSON('calendario_salvar.php', { acao: 'renomear', id: li.dataset.cal, nome: novo.trim() }).then(function (j) {
					if (!j || !j.ok) { alert((j && j.erro) || 'Não foi possível renomear.'); return; }
					li.querySelector('.cal-item__nome').textContent = j.nome;
					statusSalvo('calendário renomeado');
				}).catch(function () { alert('Falha de conexão.'); });
			}
			if (e.target.closest('[data-cal-excluir]')) {
				if (!confirm('Excluir este calendário? As demandas continuam existindo, só ficam sem calendário.')) return;
				postJSON('calendario_salvar.php', { acao: 'excluir', id: li.dataset.cal }).then(function (j) {
					if (!j || !j.ok) { alert((j && j.erro) || 'Não foi possível excluir.'); return; }
					li.remove();
					statusSalvo(j.soltas ? j.soltas + ' demanda(s) ficaram sem calendário' : 'calendário excluído');
				}).catch(function () { alert('Falha de conexão.'); });
			}
		});
	}

	/* no formulário da demanda, mostra só os calendários do cliente escolhido */
	function filtrarCalendarios(form) {
		var caixa = form.querySelector('[data-cal-select]');
		var cli = form.querySelector('[name=cliente_id]');
		if (!caixa || !cli) return;
		var atual = cli.value;
		var temAlgum = false;
		caixa.querySelectorAll('[data-cliente]').forEach(function (op) {
			var ok = op.getAttribute('data-cliente') === atual;
			var input = op.querySelector('input');
			op.hidden = !ok;
			/* calendário de outro cliente: desmarca e não vai no envio */
			if (!ok && input) { input.checked = false; input.disabled = true; }
			if (ok && input) input.disabled = false;
			if (ok) temAlgum = true;
		});
		caixa.hidden = !temAlgum;
	}
	document.addEventListener('change', function (e) {
		if (!e.target.matches || !e.target.matches('[name=cliente_id]')) return;
		var form = e.target.closest('form');
		if (form) filtrarCalendarios(form);
	});

	/* ---- Link dentro do campo: azul por trás + atalho clicável ------- */
	/* O campo de digitar não aceita texto colorido, então o texto dele fica
	   invisível e quem aparece é um espelho atrás, com as mesmas medidas,
	   onde o link sai azul. Digitar, colar e selecionar seguem iguais. */
	var CAMPOS_LINK = '.descricao textarea, textarea[name=objetivo], textarea[name=legenda]';
	var RE_LINK = /(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+)/gi;
	var MEDIDAS = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'wordSpacing',
		'textTransform', 'textIndent', 'textAlign', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
		'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth'];

	function escapaHtml(s) {
		return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	}
	function limpaFim(u) { return u.replace(/[.,;:!?)\]}>"']+$/, ''); }
	function linksDoTexto(txt) {
		var achados = (txt || '').match(RE_LINK) || [], vistos = {}, lista = [];
		achados.forEach(function (u) {
			u = limpaFim(u);
			if (!u || vistos[u]) return;
			vistos[u] = 1; lista.push(u);
		});
		return lista;
	}
	function href(u) { return /^https?:/i.test(u) ? u : 'https://' + u; }
	function rotuloLink(u) {
		var t = u.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
		return t.length > 46 ? t.slice(0, 44) + '…' : t;
	}
	/* mesmo texto do campo, só que com os links marcados */
	function textoComLinks(txt) {
		var partes = String(txt == null ? '' : txt).split(RE_LINK);
		var h = partes.map(function (p, i) {
			if (i % 2 === 0) return escapaHtml(p);
			var url = limpaFim(p);
			return '<span class="realce__l">' + escapaHtml(url) + '</span>' + escapaHtml(p.slice(url.length));
		}).join('');
		return h + '\n'; /* a quebra final mantém o espelho do tamanho do texto */
	}
	/* o espelho gruda nas bordas do campo pelo CSS; aqui só igualamos fonte,
	   recuos e a sobra da barra de rolagem, pra quebrar linha no mesmo lugar */
	function realceMedidas(ta, esp) {
		var c = getComputedStyle(ta);
		MEDIDAS.forEach(function (p) { esp.style[p] = c[p]; });
		var barra = ta.offsetWidth - ta.clientWidth - (parseFloat(c.borderLeftWidth) || 0) - (parseFloat(c.borderRightWidth) || 0);
		esp.style.paddingRight = ((parseFloat(c.paddingRight) || 0) + Math.max(0, barra)) + 'px';
	}
	function realceMontar(ta) {
		if (ta.dataset.realce) return ta.previousElementSibling;
		var pai = ta.parentNode;
		if (!pai) return null;
		var cor = getComputedStyle(ta).color;
		/* trocar o campo de lugar tira o foco — guarda onde o cursor estava */
		var tinhaFoco = document.activeElement === ta, ini = ta.selectionStart, fim = ta.selectionEnd;
		var wrap = document.createElement('div');
		wrap.className = 'realce';
		pai.insertBefore(wrap, ta);
		var esp = document.createElement('div');
		esp.className = 'realce__espelho';
		esp.setAttribute('aria-hidden', 'true');
		wrap.appendChild(esp);
		wrap.appendChild(ta);
		esp.style.color = cor;
		ta.dataset.realce = '1';
		ta.classList.add('realce__campo');
		realceMedidas(ta, esp);
		if (tinhaFoco) { ta.focus(); try { ta.setSelectionRange(ini, fim); } catch (e) {} }
		ta.addEventListener('scroll', function () { esp.scrollTop = ta.scrollTop; esp.scrollLeft = ta.scrollLeft; });
		/* o observador precisa ficar guardado, senão o navegador pode descartá-lo */
		if (window.ResizeObserver) {
			ta._realceRO = new ResizeObserver(function () { realceMedidas(ta, esp); });
			ta._realceRO.observe(ta);
		}
		return esp;
	}
	/* logo abaixo do campo, um atalho pra abrir cada link do texto */
	function atalhosCampo(ta, links) {
		var alvo = ta.closest('[data-editor]') || ta.closest('.realce') || ta;
		var pai = alvo.parentNode;
		if (!pai) return;
		var cx = alvo.nextElementSibling;
		if (!cx || !cx.classList || !cx.classList.contains('campo-links')) {
			cx = document.createElement('div');
			cx.className = 'campo-links';
			pai.insertBefore(cx, alvo.nextSibling);
		}
		cx.textContent = '';
		cx.hidden = !links.length;
		links.forEach(function (u) {
			var a = document.createElement('a');
			a.className = 'campo-links__l';
			a.href = href(u);
			a.target = '_blank';
			a.rel = 'noopener';
			a.title = u;
			a.textContent = '🔗 ' + rotuloLink(u);
			cx.appendChild(a);
		});
	}
	function linksCampo(ta) {
		if (!ta || ta.tagName !== 'TEXTAREA') return;
		var esp = realceMontar(ta);
		if (esp) {
			esp.innerHTML = textoComLinks(ta.value);
			esp.scrollTop = ta.scrollTop;
			realceMedidas(ta, esp);
		}
		atalhosCampo(ta, linksDoTexto(ta.value));
	}
	function linksCampos(escopo) {
		(escopo || document).querySelectorAll(CAMPOS_LINK).forEach(linksCampo);
	}
	document.addEventListener('input', function (e) {
		if (e.target.matches && e.target.matches(CAMPOS_LINK)) linksCampo(e.target);
	});
	/* clicar no atalho não pode focar o campo de novo (ele fica dentro do label) */
	document.addEventListener('click', function (e) {
		if (e.target.closest('.campo-links__l')) e.stopPropagation();
	});
	window.addEventListener('resize', function () { linksCampos(document); });
	linksCampos(document);

	/* ---- Compartilhar demanda (link público de leitura) -------------- */
	/* um clique só: gera o link (se ainda não existe), copia e fica verde */
	document.addEventListener('click', function (e) {
		var b = e.target.closest('[data-share]');
		if (b) {
			e.preventDefault();
			if (b.dataset.url) { copiarShare(b, b.dataset.url); return; }
			b.disabled = true;
			postJSON('tarefa_share.php', { id: b.getAttribute('data-tarefa'), acao: 'criar' }).then(function (j) {
				b.disabled = false;
				if (!j || !j.ok) { alert((j && j.erro) || 'Não consegui gerar o link.'); return; }
				b.dataset.url = j.url;
				mostrarShareOff(b, true);
				copiarShare(b, j.url);
			}).catch(function () { b.disabled = false; alert('Falha de conexão.'); });
			return;
		}
		var off = e.target.closest('[data-share-revogar]');
		if (!off) return;
		e.preventDefault();
		if (!confirm('Desativar este link? Quem já tem o endereço deixa de conseguir abrir.')) return;
		var botao = escopoShare(off).querySelector('[data-share]');
		postJSON('tarefa_share.php', { id: botao && botao.getAttribute('data-tarefa'), acao: 'revogar' }).then(function (j) {
			if (!j || !j.ok) { alert((j && j.erro) || 'Não consegui desativar.'); return; }
			if (botao) botao.dataset.url = '';
			mostrarShareOff(off, false);
			statusSalvo('link desativado');
		}).catch(function () { alert('Falha de conexão.'); });
	});
	function escopoShare(el) {
		return el.closest('.tarefa-acoes') || el.closest('.tarefa-modal') || document;
	}
	/* o "desativar link compartilhado" só aparece quando o link está ligado */
	function mostrarShareOff(el, ligado) {
		var off = escopoShare(el).querySelector('[data-share-revogar]');
		if (off) off.hidden = !ligado;
	}
	/* copia e deixa o botão verde por alguns segundos */
	function copiarShare(b, url) {
		copiar(url, 'link copiado');
		if (!b.dataset.rotulo) b.dataset.rotulo = b.textContent;
		b.textContent = '✓ Link copiado';
		b.classList.add('is-copiado');
		clearTimeout(b._shareTimer);
		b._shareTimer = setTimeout(function () {
			b.classList.remove('is-copiado');
			b.textContent = b.dataset.rotulo;
		}, 2500);
	}
	function copiar(texto, aviso) {
		if (!texto) return;
		var ok = function () { statusSalvo(aviso); };
		if (navigator.clipboard && navigator.clipboard.writeText) {
			navigator.clipboard.writeText(texto).then(ok).catch(function () { copiarNaMao(texto, ok); });
		} else {
			copiarNaMao(texto, ok);
		}
	}
	function copiarNaMao(texto, ok) {
		var t = document.createElement('textarea');
		t.value = texto;
		t.style.position = 'fixed'; t.style.opacity = '0';
		document.body.appendChild(t); t.select();
		try { document.execCommand('copy'); ok(); } catch (err) { alert('Copie o link manualmente: ' + texto); }
		t.remove();
	}

	/* ---- Apagar comentário da jornada ------------------------------- */
	document.addEventListener('click', function (e) {
		var b = e.target.closest('[data-jcom-del]');
		if (!b) return;
		e.preventDefault(); e.stopPropagation();
		if (!confirm('Apagar este comentário?')) return;
		var li = b.closest('.jcom__item');
		li.classList.add('is-saving');
		var base = location.pathname.replace(/\/(admin|cliente)\/[^\/]*$/, '/');
		fetch(base + 'jornada_comentario_excluir.php', {
			method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ csrf: csrf(), id: b.getAttribute('data-jcom-del') })
		}).then(function (r) { return r.json(); }).then(function (j) {
			if (!j || !j.ok) { li.classList.remove('is-saving'); alert((j && j.erro) || 'Não foi possível apagar.'); return; }
			li.remove();
		}).catch(function () { li.classList.remove('is-saving'); alert('Falha de conexão.'); });
	});

	/* ---- Apagar comentário da demanda ------------------------------- */
	document.addEventListener('click', function (e) {
		var b = e.target.closest('[data-com-del]');
		if (!b) return;
		e.preventDefault(); e.stopPropagation();
		if (!confirm('Apagar este comentário e as imagens dele?')) return;
		var li = b.closest('.comentario');
		li.classList.add('is-saving');
		postJSON('comentario_excluir.php', { id: b.getAttribute('data-com-del') }).then(function (j) {
			if (!j || !j.ok) { li.classList.remove('is-saving'); alert((j && j.erro) || 'Não foi possível apagar.'); return; }
			var lista = li.parentElement;
			li.remove();
			if (lista && !lista.querySelector('.comentario')) {
				var p = document.createElement('p');
				p.className = 'muted';
				p.textContent = 'Nenhum comentário ainda.';
				lista.parentElement.insertBefore(p, lista);
				lista.remove();
			}
		}).catch(function () { li.classList.remove('is-saving'); alert('Falha de conexão.'); });
	});

	/* ---- Salvamento automático -------------------------------------- *
	 * 1) rascunho local: o que está digitado fica guardado no navegador e volta
	 *    se a página fechar/recarregar (form[data-rascunho="chave"]).
	 * 2) autosave no servidor: form[data-autosave="url"] manda de tempos em
	 *    tempos como rascunho, sem sair da tela (usado no briefing).           */
	var AVISO_MS = 2500;
	function statusSalvo(texto, ok) {
		var el = document.getElementById('salvo-status');
		if (!el) {
			el = document.createElement('div');
			el.id = 'salvo-status';
			el.className = 'salvo';
			document.body.appendChild(el);
		}
		el.textContent = texto;
		el.classList.toggle('salvo--erro', ok === false);
		el.classList.add('is-on');
		clearTimeout(el._t);
		el._t = setTimeout(function () { el.classList.remove('is-on'); }, AVISO_MS);
	}
	function campos(form) {
		return Array.prototype.filter.call(form.querySelectorAll('input, textarea, select'), function (el) {
			return el.name && el.type !== 'file' && el.type !== 'hidden' && el.type !== 'password' && el.name !== 'csrf';
		});
	}
	function chaveRascunho(form) { return 'vic:rascunho:' + (form.getAttribute('data-rascunho') || 'form'); }
	function lerRascunho(form) {
		try { return JSON.parse(localStorage.getItem(chaveRascunho(form)) || 'null'); } catch (e) { return null; }
	}
	function salvarRascunho(form) {
		var d = {};
		campos(form).forEach(function (el) {
			if (el.type === 'checkbox' || el.type === 'radio') { if (el.checked) { (d[el.name] = d[el.name] || []).push(el.value); } }
			else if (el.value !== '') d[el.name] = el.value;
		});
		if (!Object.keys(d).length) { limparRascunho(form); return false; }
		try { localStorage.setItem(chaveRascunho(form), JSON.stringify({ t: Date.now(), d: d })); } catch (e) { return false; }
		return true;
	}
	function limparRascunho(form) { try { localStorage.removeItem(chaveRascunho(form)); } catch (e) {} }
	function aplicarRascunho(form, d) {
		campos(form).forEach(function (el) {
			var v = d[el.name];
			if (v === undefined) return;
			if (el.type === 'checkbox' || el.type === 'radio') el.checked = [].concat(v).indexOf(el.value) >= 0;
			else el.value = [].concat(v)[0];
		});
		form.querySelectorAll('[data-sel-status], [data-status-id]').forEach(function (s) { s.dispatchEvent(new CustomEvent('csel:sync')); });
		linksCampos(form); /* texto restaurado: repinta os links */
	}
	function bannerRascunho(form, salvo) {
		var quando;
		if (salvo.quando) {
			quando = salvo.quando;
		} else {
			var min = Math.round((Date.now() - salvo.t) / 60000);
			quando = min < 1 ? 'agora há pouco' : (min < 60 ? 'há ' + min + ' min' : 'há ' + Math.round(min / 60) + 'h');
		}
		var box = document.createElement('div');
		box.className = 'rascunho-aviso';
		box.innerHTML = '<span>Você tem um rascunho não enviado deste formulário (' + quando + ').</span>' +
			'<button type="button" class="btn btn--small btn--verde" data-rasc-restaurar>Restaurar</button>' +
			'<button type="button" class="btn btn--small btn--outline" data-rasc-descartar>Descartar</button>';
		form.insertBefore(box, form.firstChild);
		box.querySelector('[data-rasc-restaurar]').addEventListener('click', function () {
			aplicarRascunho(form, salvo.d); box.remove(); statusSalvo('rascunho restaurado');
		});
		box.querySelector('[data-rasc-descartar]').addEventListener('click', function () {
			limparRascunho(form);
			if (form.hasAttribute('data-rascunho-servidor')) {
				postJSON(form.getAttribute('data-rascunho-servidor'), { tarefa_id: form.getAttribute('data-tarefa-id') || 0, acao: 'limpar' }).catch(function () {});
			}
			box.remove();
		});
	}
	function autosaveIniciar(escopo) {
		(escopo || document).querySelectorAll('form[data-rascunho], form[data-autosave], form[data-rascunho-servidor]').forEach(function (form) {
			if (form.dataset.autosaveOn) return;
			form.dataset.autosaveOn = '1';
			form._sujo = false;

			/* rascunho que veio do servidor (demanda): oferece restaurar */
			var doServidor = form.getAttribute('data-rascunho-dados');
			if (doServidor) {
				try {
					var d = JSON.parse(doServidor);
					if (d && Object.keys(d).length) bannerRascunho(form, { d: d, quando: form.getAttribute('data-rascunho-quando') });
				} catch (e) {}
			} else if (form.hasAttribute('data-rascunho')) {
				var salvo = lerRascunho(form);
				if (salvo && salvo.d && Object.keys(salvo.d).length) bannerRascunho(form, salvo);
			}
			if (form.hasAttribute('data-rascunho')) form.addEventListener('submit', function () { limparRascunho(form); });

			if (form.hasAttribute('data-autosave')) {
				form._timer = setInterval(function () { autosaveEnviar(form); }, 20000);
				window.addEventListener('beforeunload', function () { if (form._sujo) salvarRascunho(form); });
			}
			if (form.hasAttribute('data-rascunho-servidor')) {
				form._timer = setInterval(function () { rascunhoServidor(form); }, 15000);
				/* fechou o modal ou saiu da página com coisa nova? guarda antes */
				form.addEventListener('submit', function () { form._sujo = false; });
				document.addEventListener('click', function (e) {
					if (form._sujo && e.target.closest && e.target.closest('[data-close], .modal__close')) rascunhoServidor(form);
				});
				window.addEventListener('beforeunload', function () { if (form._sujo) salvarRascunho(form); });
			}
		});
	}
	/* autosave da demanda: guarda como RASCUNHO à parte, sem tocar na demanda publicada */
	function rascunhoServidor(form) {
		if (!form._sujo || form._enviando) return;
		var d = {};
		campos(form).forEach(function (el) {
			if ((el.type === 'checkbox' || el.type === 'radio') && !el.checked) return;
			if (el.value === '') return;
			/* várias caixinhas com o mesmo nome (ex.: calendarios[]) viram lista */
			if (el.type === 'checkbox') (d[el.name] = [].concat(d[el.name] || [])).push(el.value);
			else d[el.name] = el.value;
		});
		if (!Object.keys(d).length) return;
		form._enviando = true;
		postJSON(form.getAttribute('data-rascunho-servidor'), { tarefa_id: form.getAttribute('data-tarefa-id') || 0, dados: d })
			.then(function (j) {
				form._enviando = false;
				if (!j || !j.ok) { salvarRascunho(form); statusSalvo((j && j.erro) || 'guardei só no navegador', false); return; }
				form._sujo = false;
				limparRascunho(form);
				statusSalvo('rascunho salvo às ' + j.hora);
			})
			.catch(function () { form._enviando = false; salvarRascunho(form); statusSalvo('sem conexão — guardei no navegador', false); });
	}
	function autosaveEnviar(form) {
		if (!form._sujo || form._enviando) return;
		form._enviando = true;
		var fd = new FormData();
		fd.append('csrf', csrf());
		fd.append('acao', 'rascunho');
		fd.append('ajax', '1');
		campos(form).forEach(function (el) {
			if ((el.type === 'checkbox' || el.type === 'radio') && !el.checked) return;
			fd.append(el.name, el.value);
		});
		fetch(form.getAttribute('data-autosave'), { method: 'POST', credentials: 'same-origin', body: fd })
			.then(function (r) { return r.json(); })
			.then(function (j) {
				form._enviando = false;
				if (!j || !j.ok) { statusSalvo('não consegui salvar', false); return; }
				form._sujo = false;
				limparRascunho(form);
				statusSalvo('salvo automaticamente às ' + j.hora);
			})
			.catch(function () { form._enviando = false; salvarRascunho(form); statusSalvo('sem conexão — guardei no navegador', false); });
	}
	var tRasc;
	['input', 'change'].forEach(function (ev) {
		document.addEventListener(ev, function (e) {
			var form = e.target.closest && e.target.closest('form[data-rascunho], form[data-autosave], form[data-rascunho-servidor]');
			if (!form) return;
			form._sujo = true;
			clearTimeout(tRasc);
			tRasc = setTimeout(function () {
				if (form.hasAttribute('data-rascunho') && salvarRascunho(form)) statusSalvo('rascunho guardado no navegador');
			}, 1200);
		});
	});
	autosaveIniciar();

	/* ---- Flash some sozinho ----------------------------------------- */
	var flash = document.querySelector('.flash');
	if (flash) setTimeout(function () { flash.classList.add('is-hiding'); }, 6000);
})();
