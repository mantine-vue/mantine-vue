<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { Button, Container, Group, Stack, Text, Title } from '@mantine-vue/core'
import PageHead from '@/components/PageHead/PageHead.vue'

const description = 'The page you are looking for does not exist or has been moved.'
</script>

<template>
  <PageHead title="Page not found" :description="description" noindex />
  <Container size="sm" :py="80">
    <Stack align="center" gap="md" ta="center">
      <Text :fw="700" :fz="64" c="dimmed" :lh="1">404</Text>
      <Title :order="1">Page not found</Title>
      <Text c="dimmed"> {{ description }} Use search or start from one of the pages below. </Text>
      <Group justify="center" mt="md">
        <Button :component="RouterLink" to="/getting-started">Getting started</Button>
        <Button :component="RouterLink" to="/" variant="default">Home page</Button>
      </Group>
    </Stack>
  </Container>
</template>
