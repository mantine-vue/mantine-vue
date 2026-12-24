<script setup lang="ts">
import { Button, Group, Title } from '@mantine-vue/core'
import { Gantt } from '@mantine-vue/gantt'
import { plan, project } from './data'
</script>

<template>
  <Gantt :default-data="plan" :project="project" :grid-width="300" style="height: 580px">
    <template #default="{ controller }">
      <Group justify="space-between" p="xs">
        <Title :order="4">Website relaunch</Title>
        <Group gap="xs">
          <Gantt.Search />
          <Gantt.ZoomControls />
          <Button size="xs" @click="controller.saveBaseline()">Save a baseline</Button>
        </Group>
      </Group>
      <Gantt.Chart />
      <Gantt.SelectionBar />
    </template>
  </Gantt>
</template>
