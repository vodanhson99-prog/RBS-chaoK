import { mount } from 'svelte'
import StaffEntry from './StaffEntry.svelte'
import './app.css'

mount(StaffEntry, { target: document.getElementById('app')! })
