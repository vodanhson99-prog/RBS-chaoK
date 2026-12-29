import { mount } from 'svelte'
import Pickup from './Pickup.svelte'
import Receive from './Receive.svelte'
import './app.css'

mount(location.pathname.startsWith('/edit/') ? Receive : Pickup, { target: document.getElementById('app')! })
