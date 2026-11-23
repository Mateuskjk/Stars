import { ShareLink } from '../backlog/share-link';
import { SprintStore } from '../planning/sprint-store';
import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { PeopleStore } from '../members/people-store';
import { ApiSync } from '../api/api-sync';
import { Attachments } from '../attachments/attachments';
import { shortDate } from './project-metrics';
import { ProjectTask, ProjectTaskStore, sprintOf, sprintWindow, today } from './project-tasks';

const POINTS = [1, 2, 3, 5, 8, 13];

// Modal do cartão de atividade de projeto (página do projeto): ver, editar e excluir
@Component({
  selector: 'app-project-task-editor',
  imports: [Attachments, ShareLink],
  templateUrl: './project-task-editor.html',
})
export class ProjectTaskEditor {
  private readonly store = inject(ProjectTaskStore);
  protected readonly sprintName = (n: number) => this.sprintStore.nameOf(n); // nome da sprint da Planning
  private readonly sprintStore = inject(SprintStore);

  protected readonly columns = this.store.columns;
  protected readonly people = inject(PeopleStore).names; // membros reais da empresa escolhida
  protected readonly points = POINTS;
  protected readonly shortDate = shortDate;
  protected readonly currentSprint = sprintOf(today());

  // Rascunho: as mudanças só valem ao salvar
  protected readonly draft = signal<ProjectTask | null>(null);
  private original: ProjectTask | null = null;
  // Id da atividade no banco: os anexos gravam direto lá
  private readonly ids = inject(ApiSync).ids;
  protected readonly dbId = computed(() => {
    const task = this.draft();
    return task ? this.ids.tarefa.db(task.id) : null;
  });

  // Sprints possíveis: só a atual (para não confundir). Se a atividade está em outra, ela aparece também.
  protected readonly sprints = computed(() => {
    const own = this.draft() ? this.original?.sprint : undefined; // lê o rascunho: recalcula ao abrir outra atividade
    const list = own !== undefined && own !== this.currentSprint ? [own, this.currentSprint] : [this.currentSprint];
    return list.map((n) => ({
      number: n,
      label: `${this.sprintName(n)} · ${shortDate(sprintWindow(n).start)} – ${shortDate(sprintWindow(n).end)}${n === this.currentSprint ? ' (atual)' : ' (onde está hoje)'}`,
    }));
  });

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly confirm = viewChild.required<ElementRef<HTMLDialogElement>>('confirm');

  open(task: ProjectTask) {
    this.original = task;
    this.draft.set({ ...task });
    this.dialog().nativeElement.showModal();
  }

  protected patch(changes: Partial<ProjectTask>) {
    this.draft.update((task) => (task ? { ...task, ...changes } : task));
  }

  protected save(event: Event) {
    event.preventDefault();
    const task = this.draft();
    if (!task || !task.title.trim()) return;
    const { title, description, assignee, points, sprint, status, end } = task;
    this.store.update(task.id, { title: title.trim(), description: description?.trim() ?? '', assignee, points, sprint, status, end });
    this.dialog().nativeElement.close();
  }

  protected close() {
    this.dialog().nativeElement.close();
  }

  protected readonly confirmMode = signal<'archive' | 'delete'>('archive');

  protected ask(mode: 'archive' | 'delete') {
    this.confirmMode.set(mode);
    this.confirm().nativeElement.showModal();
  }

  // Arquivar: sai das telas e aparece em /arquivo. Excluir: sai das telas (o mesmo do Excluir do Backlog).
  protected confirmAction() {
    const task = this.draft();
    if (task) {
      if (this.confirmMode() === 'archive') this.store.archive(task.id);
      else this.store.remove(task.id);
    }
    this.confirm().nativeElement.close();
    this.dialog().nativeElement.close();
  }

  protected closeOnBackdrop(event: MouseEvent, dialog: HTMLDialogElement) {
    if (event.target === dialog) dialog.close();
  }

  protected isLate(task: ProjectTask) {
    return task.status !== 'done' && task.end < today();
  }

  protected changed() {
    const task = this.draft();
    return !!task && !!this.original && JSON.stringify(task) !== JSON.stringify(this.original);
  }
}
